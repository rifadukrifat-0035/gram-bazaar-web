import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import {
  newTotpSecret,
  encryptMfaSecret,
  recoveryCodeHashV2,
  mfaKeyRetirementStatus,
} from "../lib/mfa";
import { inspectMfaRetirement } from "../lib/mfa-retirement";
import { GET } from "../app/api/[...path]/route";
const active = Buffer.alloc(32, 0x71),
  previous = Buffer.alloc(32, 0x72),
  secret = newTotpSecret();
let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r6-retirement-"));
  Reflect.set(process.env, "NODE_ENV", "test");
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  process.env.MFA_ENCRYPTION_KEY = active.toString("hex");
  await initialize();
  for (const role of ["owner", "admin", "orders", "inventory", "customer"]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,'Fixture','unused',$1)",
      [role, role + "@example.test"],
    );
    await query(
      "INSERT INTO staff_mfa(user_id,secret_ciphertext,enabled) VALUES($1,$2,true)",
      [role, encryptMfaSecret(role, secret, active)],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at,mfa_verified_at) VALUES($1,$2,now()+interval '1 day',now())",
      [hash(role + "-test-token"), role],
    );
  }
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
  delete process.env.MFA_ENCRYPTION_KEY;
});
test("R6B complete retirement snapshot includes disabled/pending factors and malformed current-tag hashes", async () => {
  let report = await inspectMfaRetirement();
  assert.equal(report.coverage, "complete");
  assert.equal(report.eligibleSnapshot, true);
  await query(
    "UPDATE staff_mfa SET enabled=false,secret_ciphertext=$1,pending_until=now()-interval '1 day' WHERE user_id='admin'",
    [encryptMfaSecret("admin", secret, previous)],
  );
  const current = recoveryCodeHashV2("owner", "FAKE-CODE", active);
  await query(
    "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES('owner',$1)",
    [current.slice(0, -64) + "malformed"],
  );
  report = await inspectMfaRetirement();
  assert.equal(report.eligibleSnapshot, false);
  assert.equal(report.counts?.factors, 5);
  assert.equal(report.counts?.disabled, 1);
  assert.equal(report.counts?.factorsNeedingRekey, 1);
  assert.equal(report.counts?.codesNeedingReissue, 1);
  assert.equal(
    mfaKeyRetirementStatus(active, [], [{ code_hash: current.slice(0, -64) }])
      .safe,
    false,
  );
  await query(
    "UPDATE staff_mfa SET secret_ciphertext=$1 WHERE user_id='admin'",
    [encryptMfaSecret("admin", secret, active)],
  );
  await query(
    "UPDATE mfa_recovery_codes SET code_hash=$1 WHERE user_id='owner'",
    [current],
  );
  assert.equal((await inspectMfaRetirement()).eligibleSnapshot, true);
});
test("R6B retirement snapshot rejects missing owner enrollment and live password challenges without mutation", async () => {
  await query("UPDATE staff_mfa SET enabled=false WHERE user_id='owner'");
  assert(
    (await inspectMfaRetirement()).blockers.includes(
      "owner_enrollment_incomplete",
    ),
  );
  await query("UPDATE staff_mfa SET enabled=true WHERE user_id='owner'");
  await query(
    "INSERT INTO mfa_challenges(token_hash,user_id,expires_at) VALUES('synthetic','owner',now()+interval '5 minutes')",
  );
  const report = await inspectMfaRetirement();
  assert.equal(report.eligibleSnapshot, false);
  assert.equal(report.counts?.activeChallenges, 1);
  assert.equal(
    (await query("SELECT count(*)::int AS n FROM mfa_challenges")).rows[0].n,
    1,
  );
  await query("DELETE FROM mfa_challenges WHERE token_hash='synthetic'");
});
test("R6B retirement API is owner-only, private and never exposes factor material or keys", async () => {
  for (const role of [
    "owner",
    "admin",
    "orders",
    "inventory",
    "customer",
    null,
  ]) {
    const r = await GET(
      new Request("http://localhost/api/admin/security/mfa-retirement", {
        headers: role ? { Cookie: "gram_session=" + role + "-test-token" } : {},
      }),
      {
        params: Promise.resolve({
          path: ["admin", "security", "mfa-retirement"],
        }),
      },
    );
    assert.equal(r.status, role === "owner" ? 200 : 403);
    assert.equal(r.headers.get("cache-control"), "no-store");
    const text = await r.text();
    for (const value of [
      secret,
      active.toString("hex"),
      "secret_ciphertext",
      "code_hash",
      "@example.test",
    ])
      assert(!text.includes(value));
  }
});
test("R6B retirement cannot succeed with unavailable key configuration", async () => {
  delete process.env.MFA_ENCRYPTION_KEY;
  assert.deepEqual(await inspectMfaRetirement(), {
    eligibleSnapshot: false,
    coverage: "unverified",
    blockers: ["complete_visibility_or_configuration_unverified"],
  });
  process.env.MFA_ENCRYPTION_KEY = active.toString("hex");
});
