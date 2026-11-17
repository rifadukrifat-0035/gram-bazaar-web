import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, mkdtemp, writeFile, stat, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes, createHash } from "node:crypto";
import {
  BackupPolicyError,
  validateBackupTarget,
  dumpPlan,
  validateStorage,
  configuredStorage,
  assertSeparateRestore,
  sealArchive,
  authenticateArchive,
  archiveSha256,
  type PrivateStoragePolicy,
} from "../lib/backup-policy";
const project = "a".repeat(20);
const target = {
  project,
  host: `db.${project}.supabase.co`,
  database: "postgres",
  user: "backup_reader",
};
const caPem = await readFile("tests/fixtures/backup-synthetic-ca.pem", "utf8");
const ca = {
  file: "/run/gram-backup/ca",
  pem: caPem,
  sha256: createHash("sha256").update(caPem).digest("hex"),
  host: target.host,
};
const secret = "SYNTHETIC_BACKUP_PASSWORD_SENTINEL";
const uri = `postgresql://${target.user}:${secret}@${target.host}:5432/postgres?sslmode=verify-full`;

test("backup target requires credentials, approved project/database/user and exact verify-full URL", () => {
  assert.deepEqual(validateBackupTarget(uri, target), target);
  for (const candidate of [
    undefined,
    "",
    "invalid",
    uri.replace(secret, ""),
    uri.replace(project, "b".repeat(20)),
    uri.replace("/postgres?", "/other?"),
    uri.replace("backup_reader", "postgres"),
    uri.replace(":5432", ":6543"),
    ...["disable", "prefer", "require", "verify-ca"].map((x) =>
      uri.replace("verify-full", x),
    ),
    uri + "&sslmode=disable",
    uri + "&hostaddr=127.0.0.1",
    uri + "&options=-cdefault_transaction_read_only=off",
    uri + "&service=unsafe",
    uri + "#fragment",
    uri.replace(secret, "%0Ainjected"),
  ])
    assert.throws(
      () => validateBackupTarget(candidate, target),
      BackupPolicyError,
    );
  assert.throws(() =>
    validateBackupTarget(uri, { ...target, project: "b".repeat(20) }),
  );
});

test("dump plan uses argument arrays, fixed read-only/TLS env and no inherited overrides or credentials", () => {
  const plan = dumpPlan(target, ca, "/run/gram-backup/pass");
  assert.equal(plan.executable, "/usr/bin/pg_dump");
  assert.deepEqual(plan.args, [
    "--format=custom",
    "--no-password",
    "--lock-wait-timeout=10s",
    "--schema=public",
  ]);
  assert.match(plan.env.PGOPTIONS, /default_transaction_read_only=on/);
  assert.equal(plan.env.PGSSLMODE, "verify-full");
  assert.equal(plan.env.PGSSLMINPROTOCOLVERSION, "TLSv1.2");
  for (const key of [
    "PGPASSWORD",
    "PGHOSTADDR",
    "PGSERVICE",
    "DATABASE_URL",
    "LD_PRELOAD",
    "NODE_OPTIONS",
  ])
    assert.equal(Object.hasOwn(plan.env, key), false);
  assert(!JSON.stringify(plan).includes(secret));
  for (const user of ["x;touch /tmp/injected", "--help", "x\n"])
    assert.throws(() =>
      dumpPlan({ ...target, user }, ca, "/run/gram-backup/pass"),
    );
  for (const file of [
    "/tmp/ca",
    "$(touch /tmp/injected)",
    "/run/gram-backup/../ca",
    "/run/gram-backup/pass",
  ])
    assert.throws(() =>
      dumpPlan(target, { ...ca, file }, "/run/gram-backup/pass"),
    );
});

const policy: PrivateStoragePolicy = {
  ownerApproval: "OWNER_REVIEW_PENDING",
  destination: "private-backup://owner-vault",
  publicAccess: false,
  encryptedAtRest: true,
  retentionDays: 30,
  keyCustody: "separate",
  access: "backup-writer-recovery-reader",
  offSite: true,
};
test("storage rejects public/local/GitHub destinations and remains unconfigured even with valid declarations", () => {
  validateStorage(policy);
  for (const change of [
    { publicAccess: true },
    { encryptedAtRest: false },
    { offSite: false },
    { retentionDays: 0 },
    { retentionDays: 366 },
    { retentionDays: 1.5 },
    { ownerApproval: "" },
    { keyCustody: "archive" },
    { access: "public" },
    ...[
      "https://public.example/backup",
      "s3://bucket",
      "github-artifact://backup",
      "file:///tmp/backup",
      "./backups",
    ].map((destination) => ({ destination })),
  ])
    assert.throws(() =>
      validateStorage({ ...policy, ...change } as PrivateStoragePolicy),
    );
  assert.throws(configuredStorage, BackupPolicyError);
});

test("restore refuses source identity despite different role/database/case", () => {
  for (const change of [
    {},
    { user: "other" },
    { database: "other" },
    { host: target.host.toUpperCase(), project: "b".repeat(20) },
    { host: "alias" },
  ])
    assert.throws(() =>
      assertSeparateRestore(target, { ...target, ...change }),
    );
  assertSeparateRestore(target, {
    ...target,
    project: "b".repeat(20),
    host: "isolated.invalid",
  });
});

test("CLI fails closed and redacts sentinel values for missing/valid/invalid credentials and hostile args", () => {
  const invoke = (args: string[], extra = {}) =>
    spawnSync(
      process.execPath,
      ["--import", "tsx", "scripts/backup-operator.ts", ...args],
      {
        encoding: "utf8",
        timeout: 15000,
        env: {
          NODE_ENV: "test",
          PATH: process.env.PATH,
          BACKUP_DATABASE_URL: "",
          ...extra,
        },
      },
    );
  for (const extra of [
    {},
    { BACKUP_DATABASE_URL: secret },
    {
      BACKUP_DATABASE_URL: uri,
      BACKUP_APPROVED_PROJECT: project,
      BACKUP_APPROVED_HOST: target.host,
      BACKUP_APPROVED_DATABASE: "postgres",
      BACKUP_APPROVED_USER: "backup_reader",
      PGHOSTADDR: "persistent.example.invalid",
      PGOPTIONS: secret,
    },
  ]) {
    const result = invoke(["--backup"], extra);
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^Backup refused: source-only milestone;/);
    assert(!result.stderr.includes(secret));
    assert(!result.stderr.includes(target.host));
  }
  const invalid = invoke(["--backup", secret]);
  assert.equal(invalid.status, 1);
  assert(!invalid.stderr.includes(secret));
  const plan = invoke(["--plan"], { DATABASE_URL: secret });
  assert.equal(plan.status, 0);
  assert.equal(JSON.parse(plan.stdout).databaseConnected, false);
  assert.equal(JSON.parse(plan.stdout).liveExportEnabled, false);
  assert(!plan.stdout.includes(secret));
});

test("archive contract authenticates checksum and GCM before restore with private scratch and failure cleanup", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "gram-policy-")),
    key = randomBytes(32);
  const source = dir + "/source",
    sealed = dir + "/sealed",
    restored = dir + "/restored";
  try {
    await writeFile(source, randomBytes(150000), { mode: 0o600 });
    const checksum = await sealArchive(source, sealed, key);
    assert.equal(checksum, await archiveSha256(sealed));
    await authenticateArchive(sealed, restored, key, checksum);
    assert.deepEqual(await readFile(source), await readFile(restored));
    assert.equal((await stat(restored)).mode & 0o777, 0o600);
    const original = await readFile(sealed);
    for (const [index, bytes] of [
      original.subarray(0, 30),
      original.subarray(0, -1),
      ...[0, 22, original.length - 1].map((i) => {
        const b = Buffer.from(original);
        b[i] ^= 1;
        return b;
      }),
    ].entries()) {
      const bad = dir + "/bad" + index,
        out = dir + "/out" + index;
      await writeFile(bad, bytes, { mode: 0o600 });
      // Recomputed checksum must not bypass GCM authenticity.
      await assert.rejects(
        authenticateArchive(bad, out, key, await archiveSha256(bad)),
      );
      await assert.rejects(stat(out), { code: "ENOENT" });
    }
    const out = dir + "/wrong";
    await assert.rejects(
      authenticateArchive(sealed, out, randomBytes(32), checksum),
    );
    await assert.rejects(authenticateArchive(sealed, out, key, "0".repeat(64)));
    await assert.rejects(stat(out), { code: "ENOENT" });
  } finally {
    key.fill(0);
    await rm(dir, { recursive: true, force: true });
  }
});

test("manual workflow has only workflow_dispatch, no secret/artifact/live path; CI harness is isolated", async () => {
  const workflow = await readFile(
    ".github/workflows/manual-backup.yml",
    "utf8",
  );
  const triggers = workflow.split("\non:\n")[1].split("\npermissions:")[0];
  assert.equal(triggers.trim(), "workflow_dispatch:");
  assert(
    !/secrets\.|upload-artifact|pull_request|schedule:|\bpush:|--backup|environment:/.test(
      workflow,
    ),
  );
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /contents: read/);
  const harness = await readFile("scripts/verify-backup-postgres.mjs", "utf8");
  assert.match(harness, /"--network",\s*"none"/);
  assert.match(harness, /"--tmpfs",\s*"\/var\/lib\/postgresql\/data"/);
  assert(
    !/process\.env\.(DATABASE_URL|BACKUP_DATABASE_URL)|--publish|--network.*host/.test(
      harness,
    ),
  );
  const fixture = await readFile("scripts/verify-backup-postgres.ts", "utf8");
  assert.match(fixture, /PGHOST: "\/var\/run\/postgresql"/);
  assert(!/process\.env\.(DATABASE_URL|BACKUP_DATABASE_URL)/.test(fixture));
  const operator = await readFile("scripts/backup-operator.ts", "utf8");
  assert(
    !/from ["'](?:pg|node:child_process|node:net|node:https)["']/.test(
      operator,
    ),
  );
});
