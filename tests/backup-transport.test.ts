import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, createCipheriv } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  BackupPolicyError,
  validateBackupTarget,
  dumpPlan,
} from "../lib/backup-policy";
import { reportBackupScope } from "../lib/backup-scope";
import {
  authenticateDriveCandidate,
  rehearseDriveHandoff,
  type GoogleDriveBackupAdapter,
  type DriveFolder,
  type DriveReceipt,
  type CiphertextProof,
} from "../lib/backup-drive";
const project = "a".repeat(20);
const direct = {
  mode: "direct" as const,
  project,
  host: `db.${project}.supabase.co`,
  database: "postgres",
  user: "backup_reader",
};
// Arbitrary synthetic cluster; never an inferred or configured owner endpoint.
const pool = {
  ...direct,
  mode: "session-pooler" as const,
  host: "synthetic-cluster.pooler.supabase.com",
  user: `backup_reader.${project}`,
};
const url = (t: { user: string; host: string } = pool) =>
  `postgresql://${t.user}:SYNTHETIC%3Aencoded%40password@${t.host}:5432/postgres?sslmode=verify-full`;
const pem = await readFile("tests/fixtures/backup-synthetic-ca.pem", "utf8");
const sha = (b: string | Buffer) =>
  createHash("sha256").update(b).digest("hex");
const ca = {
  file: "/run/gram-backup/ca",
  pem,
  sha256: sha(pem),
  host: pool.host,
};

test("direct and exact owner-approved synthetic session endpoint accepted", () => {
  assert.deepEqual(validateBackupTarget(url(), pool), pool);
  assert.deepEqual(validateBackupTarget(url(direct), direct), direct);
});
for (const [name, candidate] of Object.entries({
  "unknown cluster": url().replace("synthetic-cluster", "unapproved-cluster"),
  "transaction port": url().replace(":5432", ":6543"),
  "wrong user suffix": url().replace(
    `backup_reader.${project}`,
    `backup_reader.${"b".repeat(20)}`,
  ),
  "wrong role": url().replace("backup_reader", "postgres"),
  "suffix spoof": url().replace(".supabase.com", ".supabase.com.evil.invalid"),
  "alternate host": url().replace(pool.host, "evil.supabase.com"),
  "encoded host": url().replace("synthetic-cluster", "%73ynthetic-cluster"),
  "encoded user": url().replace("backup_reader", "%62ackup_reader"),
  "encoded newline": url().replace("SYNTHETIC", "%0A"),
  "encoded tab": url().replace("SYNTHETIC", "%09"),
  "encoded nul": url().replace("SYNTHETIC", "%00"),
  "malformed escape": url().replace("SYNTHETIC", "%QQ"),
  "malformed unicode": url().replace("SYNTHETIC", "%FF"),
  "raw newline": url().replace("SYNTHETIC", "\n"),
  backslash: url().replace("SYNTHETIC", "\\"),
  "duplicate security": url() + "&sslmode=verify-full",
  "encoded duplicate": url() + "&%73slmode=verify-full",
  "host redirect": url() + "&hostaddr=127.0.0.1",
  "service override": url() + "&service=other",
  "unexpected timeout": url() + "&connect_timeout=1",
  "weak TLS": url().replace("verify-full", "prefer"),
}))
  test(`connection rejects ${name} with redacted error`, () => {
    assert.throws(
      () => validateBackupTarget(candidate, pool),
      (e: unknown) =>
        e instanceof BackupPolicyError &&
        !e.message.includes("SYNTHETIC") &&
        !e.message.includes(pool.host),
    );
  });
test("approval record cannot mix project, mode, hostname or username", () => {
  for (const change of [
    { project: "b".repeat(20) },
    { mode: "direct" },
    { mode: "other" },
    { host: "evil.supabase.com" },
    { user: "backup_reader" },
  ])
    assert.throws(() =>
      validateBackupTarget(url(), { ...pool, ...change } as typeof pool),
    );
});
test("TLS uses actual mode hostname, approved CA, minimum TLS and no bypass", () => {
  for (const target of [direct, pool]) {
    const plan = dumpPlan(
      target,
      { ...ca, host: target.host },
      "/run/gram-backup/pass",
    );
    assert.equal(plan.env.PGHOST, target.host);
    assert.equal(plan.env.PGSSLMODE, "verify-full");
    assert.equal(plan.env.PGSSLROOTCERT, ca.file);
    assert.equal(plan.env.PGSSLMINPROTOCOLVERSION, "TLSv1.2");
    assert.equal(plan.env.PGCONNECT_TIMEOUT, "10");
    assert(!("PGHOSTADDR" in plan.env));
  }
  for (const change of [
    { host: direct.host },
    { pem: "" },
    { pem: "unapproved" },
    { sha256: "0".repeat(64) },
    { file: "" },
    { pem: "not-a-certificate", sha256: sha("not-a-certificate") },
  ])
    assert.throws(() =>
      dumpPlan(pool, { ...ca, ...change }, "/run/gram-backup/pass"),
    );
});
test("scope is public only and explicitly reports incomplete recovery", () => {
  const report = reportBackupScope();
  assert.equal(report.completeSupabaseRecovery, false);
  assert.equal(report.scope.public, "included");
  assert.equal(report.scope.auth, "requires-additional-investigation");
  assert.equal(
    report.scope.storageObjectBytes,
    "requires-separately-controlled-export",
  );
  assert.equal(report.scope.applicationEnvironment, "not-covered");
});
const key = Buffer.alloc(32, 7); // Public synthetic fixture, never a real backup key.
const header = Buffer.concat([Buffer.from("GBBKv001"), Buffer.alloc(12, 4)]);
const cipher = createCipheriv("aes-256-gcm", key, header.subarray(8));
cipher.setAAD(header);
const sealed = Buffer.concat([
  header,
  cipher.update("synthetic fixture only"),
  cipher.final(),
  cipher.getAuthTag(),
]);
const policy = {
  folderId: "synthetic-folder",
  ownerId: "synthetic-owner",
  retentionDays: 30,
  deletionProtection: "separate-owner-controlled-copy" as const,
};
class FakeDrive implements GoogleDriveBackupAdapter {
  folder: DriveFolder = {
    id: policy.folderId,
    name: "GramBazaar-Encrypted-Backups",
    trashed: false,
    permissionInspectionComplete: true,
    permissions: [{ type: "user", role: "owner", principalId: policy.ownerId }],
  };
  objects = new Map<string, Buffer>();
  receipts: DriveReceipt[] = [];
  fault = "";
  inspections = 0;
  async inspectEffectiveFolder() {
    this.inspections++;
    if (this.fault === "drift" && this.inspections > 1)
      return { ...this.folder, permissionInspectionComplete: false };
    return this.folder;
  }
  async createExclusive(folderId: string, name: string, bytes: Buffer) {
    if (this.objects.has(name)) throw new Error("collision");
    this.objects.set(name, Buffer.from(bytes));
    if (this.fault === "interrupted")
      throw new Error("SYNTHETIC_TOKEN_MUST_NOT_LOG");
    return {
      folderId: this.fault === "folder" ? "other-folder" : folderId,
      name: this.fault === "name" ? "other.gbbk" : name,
      objectId: "synthetic-object",
      complete: this.fault !== "incomplete",
      bytes: this.fault === "size" ? bytes.length - 1 : bytes.length,
    };
  }
  async readBack() {
    return this.fault === "mismatch"
      ? Buffer.from("wrong")
      : Buffer.from([...this.objects.values()][0]);
  }
  async persistReceipt(receipt: DriveReceipt) {
    if (this.fault === "receipt") throw new Error("persistence failed");
    this.receipts.push(receipt);
  }
}
const proof = () => authenticateDriveCandidate(sealed, key, sha(sealed));
test("fake Drive uploads authenticated ciphertext, independently reads back, persists non-sensitive receipt", async () => {
  const fake = new FakeDrive();
  const receipt = await rehearseDriveHandoff(
    fake,
    policy,
    "synthetic-backup-001",
    proof(),
  );
  assert.deepEqual(fake.objects.get("synthetic-backup-001.gbbk"), sealed);
  assert.equal(fake.receipts.length, 1);
  assert.equal(receipt.recoveryVerified, false);
  assert(!JSON.stringify(receipt).includes(key.toString("hex")));
  await assert.rejects(
    rehearseDriveHandoff(fake, policy, "synthetic-backup-001", proof()),
    BackupPolicyError,
  );
  assert.equal(fake.receipts.length, 1);
});
for (const condition of [
  "public",
  "shared",
  "identity",
  "incomplete-inspection",
  "trashed",
  "wrong-owner",
])
  test(`Drive rejects ${condition} folder before upload`, async () => {
    const fake = new FakeDrive();
    if (condition === "public")
      fake.folder = {
        ...fake.folder,
        permissions: [{ type: "anyone", role: "reader", principalId: "" }],
      };
    if (condition === "shared")
      fake.folder = {
        ...fake.folder,
        permissions: [
          ...fake.folder.permissions,
          { type: "user", role: "reader", principalId: "other" },
        ],
      };
    if (condition === "identity") fake.folder = { ...fake.folder, id: "" };
    if (condition === "incomplete-inspection")
      fake.folder = { ...fake.folder, permissionInspectionComplete: false };
    if (condition === "trashed")
      fake.folder = { ...fake.folder, trashed: true };
    if (condition === "wrong-owner")
      fake.folder = {
        ...fake.folder,
        permissions: [{ type: "user", role: "owner", principalId: "other" }],
      };
    await assert.rejects(
      rehearseDriveHandoff(fake, policy, "synthetic-backup-001", proof()),
    );
    assert.equal(fake.objects.size, 0);
  });
test("missing configured folder identity and forged plaintext proof refused", async () => {
  const fake = new FakeDrive();
  await assert.rejects(
    rehearseDriveHandoff(
      fake,
      { ...policy, folderId: "" },
      "synthetic-backup-001",
      proof(),
    ),
  );
  await assert.rejects(
    rehearseDriveHandoff(fake, policy, "synthetic-backup-001", {
      sha256: sha(sealed),
    } as CiphertextProof),
  );
  assert.equal(fake.objects.size, 0);
});
test("plaintext, wrong SHA, wrong key and tampered ciphertext/tag cannot obtain upload proof", () => {
  assert.throws(() =>
    authenticateDriveCandidate(
      Buffer.from("plaintext dump"),
      key,
      sha("plaintext dump"),
    ),
  );
  assert.throws(() => authenticateDriveCandidate(sealed, key, "0".repeat(64)));
  assert.throws(() =>
    authenticateDriveCandidate(sealed, Buffer.alloc(32, 8), sha(sealed)),
  );
  for (const i of [22, sealed.length - 1]) {
    const bad = Buffer.from(sealed);
    bad[i] ^= 1;
    assert.throws(() => authenticateDriveCandidate(bad, key, sha(bad)));
  }
});
for (const fault of [
  "interrupted",
  "incomplete",
  "mismatch",
  "receipt",
  "drift",
  "folder",
  "name",
  "size",
])
  test(`Drive fails closed on ${fault} without durable receipt`, async () => {
    const fake = new FakeDrive();
    fake.fault = fault;
    await assert.rejects(
      rehearseDriveHandoff(fake, policy, "synthetic-backup-001", proof()),
      BackupPolicyError,
    );
    assert.equal(fake.receipts.length, 0);
  });

test("offline certificate chain verifies pooler SAN and rejects direct hostname substitution", () => {
  const args = [
    "verify",
    "-CAfile",
    "tests/fixtures/backup-synthetic-ca.pem",
    "-purpose",
    "sslserver",
    "-verify_hostname",
  ];
  execFileSync(
    "openssl",
    [...args, pool.host, "tests/fixtures/backup-synthetic-pooler.pem"],
    { stdio: "pipe" },
  );
  assert.throws(() =>
    execFileSync(
      "openssl",
      [...args, direct.host, "tests/fixtures/backup-synthetic-pooler.pem"],
      { stdio: "pipe" },
    ),
  );
});

test("proof binds a private snapshot despite caller buffer mutation", async () => {
  const input = Buffer.from(sealed);
  const candidate = authenticateDriveCandidate(input, key, sha(input));
  input.fill(0);
  const fake = new FakeDrive();
  await rehearseDriveHandoff(fake, policy, "synthetic-backup-002", candidate);
  assert.deepEqual(fake.objects.get("synthetic-backup-002.gbbk"), sealed);
});
test("operator and Drive contract import no network/provider client and never read credentials", async () => {
  for (const file of [
    "scripts/backup-operator.ts",
    "lib/backup-drive.ts",
    "lib/backup-scope.ts",
  ]) {
    const source = await readFile(file, "utf8");
    assert(
      !/process\.env|fetch\s*\(|from ["'](?:pg|googleapis|node:(?:net|tls|https?|child_process))["']/.test(
        source,
      ),
    );
  }
});
