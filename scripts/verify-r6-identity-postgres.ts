import assert from "node:assert/strict";
import { initialize, query, transaction, database, close } from "../lib/db";
import { hash, passwordHashAsync } from "../lib/auth";
import {
  encryptMfaSecret,
  newTotpSecret,
  totpCode,
  generateRecoveryCodes,
  recoveryCodeHashV2,
} from "../lib/mfa";
import {
  inspectMfaRetirement,
  readMfaRetirementSnapshot,
} from "../lib/mfa-retirement";
import { POST } from "../app/api/[...path]/route";
if (
  process.env.R6_IDENTITY_DISPOSABLE !== "owned-network-none" ||
  process.env.NODE_ENV !== "test" ||
  process.env.DATABASE_URL !==
    "postgresql://postgres@localhost/postgres?host=/var/run/postgresql"
)
  throw new Error(
    "Identity verification requires its own offline PostgreSQL container",
  );
const baseline = process.env.R6_IDENTITY_BASELINE === "true";
const key = Buffer.alloc(32, 0x78),
  old = Buffer.alloc(32, 0x79),
  secret = newTotpSecret();
process.env.R6_FORCE_STAFF_MFA = "true";
process.env.MFA_ENCRYPTION_KEY = key.toString("hex");
const password = "R6-native-identity-fixture-only!";
try {
  await initialize();
  assert.equal((await inspectMfaRetirement()).eligibleSnapshot, false); // empty DB never approves retirement
  await query(
    "INSERT INTO users(id,email,name,password,role) VALUES('identity-owner','identity-owner@example.test','Fixture',$1,'owner')",
    [await passwordHashAsync(password)],
  );
  await query(
    "INSERT INTO staff_mfa(user_id,secret_ciphertext,enabled) VALUES('identity-owner',$1,true)",
    [encryptMfaSecret("identity-owner", secret, key)],
  );
  for (const token of ["first-session", "second-session"])
    await query(
      "INSERT INTO sessions(token,user_id,expires_at,mfa_verified_at) VALUES($1,'identity-owner',now()+interval '1 day',now())",
      [hash(token)],
    );
  const pool = await database(),
    gate = await pool.connect();
  await gate.query("BEGIN");
  await gate.query("SELECT id FROM users WHERE id='identity-owner' FOR UPDATE");
  const rotate = (token: string) =>
    POST(
      new Request("http://localhost/api/auth/mfa/recovery/regenerate", {
        method: "POST",
        headers: {
          Origin: "http://localhost",
          "Content-Type": "application/json",
          Cookie: "gram_session=" + token,
        },
        body: JSON.stringify({ password, code: totpCode(secret) }),
      }),
      {
        params: Promise.resolve({
          path: ["auth", "mfa", "recovery", "regenerate"],
        }),
      },
    );
  const requests = [rotate("first-session"), rotate("second-session")];
  let waiting = false;
  try {
    for (let attempt = 0; attempt < 200; attempt++) {
      const blocked = (
        await query(
          "SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE $1",
          ["SELECT password,role FROM users WHERE id=% FOR%"],
        )
      ).rows[0].n;
      if (blocked >= 2) {
        waiting = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  } finally {
    await gate.query("COMMIT");
    gate.release();
  }
  const responses = await Promise.all(requests),
    statuses = responses.map((r) => r.status).sort();
  assert(
    waiting,
    "Both independent requests must reach the held account lock before release",
  );
  if (baseline) {
    assert.deepEqual(statuses, [200, 500]);
    console.log(
      "REPRODUCED baseline: two different staff sessions cause one recovery-rotation deadlock/HTTP 500",
    );
  } else {
    assert.equal(statuses.filter((s) => s === 200).length, 1);
    assert.equal(statuses.filter((s) => s === 401 || s === 403).length, 1);
    assert.equal(
      (
        await query(
          "SELECT count(*)::int AS n FROM sessions WHERE user_id='identity-owner'",
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (
        await query(
          "SELECT count(*)::int AS n FROM mfa_recovery_codes WHERE user_id='identity-owner'",
        )
      ).rows[0].n,
      10,
    );
    console.log(
      "PASS actual pg.Pool/API: different-session rotation serializes before session locks, one winner, no deadlock",
    );
  }

  // Logout-all must serialize with a pre-existing MFA verification, so that
  // consuming a challenge cannot resurrect a session after revocation returns.
  const winner = responses.find((r) => r.status === 200)!;
  const winnerToken = winner.headers
    .get("set-cookie")!
    .match(/gram_session=([a-f0-9]{64})/)![1];
  const challengeToken = "b".repeat(64);
  const recovery = generateRecoveryCodes(1)[0];
  await query(
    "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES('identity-owner',$1)",
    [recoveryCodeHashV2("identity-owner", recovery, key)],
  );
  await query(
    "INSERT INTO mfa_challenges(token_hash,user_id,expires_at) VALUES($1,'identity-owner',now()+interval '5 minutes')",
    [hash(challengeToken)],
  );
  const factorGate = await pool.connect();
  await factorGate.query("BEGIN");
  await factorGate.query(
    "SELECT user_id FROM staff_mfa WHERE user_id='identity-owner' FOR UPDATE",
  );
  const verify = POST(
    new Request("http://localhost/api/auth/mfa/verify", {
      method: "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
        Cookie: "gram_mfa_challenge=" + challengeToken,
      },
      body: JSON.stringify({ code: recovery }),
    }),
    { params: Promise.resolve({ path: ["auth", "mfa", "verify"] }) },
  );
  async function waitForLock(pattern: string) {
    for (let i = 0; i < 200; i++) {
      const n = (
        await query(
          "SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE $1",
          [pattern],
        )
      ).rows[0].n;
      if (n > 0) return;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error("Expected scoped identity lock was not observed");
  }
  let logout: ReturnType<typeof POST> | undefined;
  try {
    await waitForLock(
      "SELECT enabled,secret_ciphertext,last_step,pending_until FROM staff_mfa%",
    );
    logout = POST(
      new Request("http://localhost/api/auth/logout-all", {
        method: "POST",
        headers: {
          Origin: "http://localhost",
          "Content-Type": "application/json",
          Cookie: "gram_session=" + winnerToken,
        },
        body: "{}",
      }),
      { params: Promise.resolve({ path: ["auth", "logout-all"] }) },
    );
    await waitForLock(
      baseline
        ? "DELETE FROM mfa_challenges WHERE user_id=%"
        : "SELECT id FROM users WHERE id=% FOR NO KEY UPDATE",
    );
  } finally {
    await factorGate.query("COMMIT");
    factorGate.release();
  }
  assert(logout);
  const logoutResults = await Promise.all([verify, logout]);
  assert.deepEqual(
    logoutResults.map((r) => r.status),
    [200, 200],
  );
  const surviving = (
    await query(
      "SELECT count(*)::int AS n FROM sessions WHERE user_id='identity-owner'",
    )
  ).rows[0].n;
  assert.equal(surviving, baseline ? 1 : 0);
  console.log(
    baseline
      ? "REPRODUCED baseline: concurrent MFA verification resurrects a session after logout-all"
      : "PASS actual pg.Pool/API: logout-all revokes concurrent MFA issuance without session resurrection",
  );
  assert.equal((await inspectMfaRetirement()).eligibleSnapshot, true);
  await query(
    "CREATE ROLE r6_visibility_probe NOLOGIN NOSUPERUSER NOBYPASSRLS",
  );
  await query(
    "GRANT SELECT ON users,staff_mfa,mfa_recovery_codes,mfa_challenges TO r6_visibility_probe",
  );
  await assert.rejects(
    transaction(async (tx) => {
      await tx.query("SET LOCAL ROLE r6_visibility_probe");
      return readMfaRetirementSnapshot(tx, key);
    }),
    (e: unknown) => (e as { code?: string }).code === "42501",
  );
  await query("GRANT USAGE ON SCHEMA public TO r6_visibility_probe");
  const restricted = await transaction(async (tx) => {
    await tx.query("SET LOCAL ROLE r6_visibility_probe");
    return readMfaRetirementSnapshot(tx, key);
  });
  assert.equal(restricted.coverage, "unverified");
  assert.equal(restricted.eligibleSnapshot, false);
  // A concurrent insertion after the first consistent read is absent from that
  // snapshot, not from the next one. This proves why snapshots cannot authorize
  // live vault changes without a coordinated old-worker drain/write fence.
  let inserted = false;
  const snapshot = await transaction((tx) =>
    readMfaRetirementSnapshot(
      {
        query: async (sql, args) => {
          const result = await tx.query(sql, args);
          if (!inserted && sql.includes("AS enrolled_owners")) {
            inserted = true;
            await query(
              "INSERT INTO users(id,email,name,password,role) VALUES('disabled-pending','pending@example.test','Fixture','unused','inventory')",
            );
            await query(
              "INSERT INTO staff_mfa(user_id,secret_ciphertext,enabled,pending_until) VALUES('disabled-pending',$1,false,now()-interval '1 day')",
              [encryptMfaSecret("disabled-pending", secret, old)],
            );
          }
          return result;
        },
      },
      key,
    ),
  );
  assert.equal(snapshot.eligibleSnapshot, true);
  assert.equal(snapshot.counts?.factors, 1);
  const next = await inspectMfaRetirement();
  assert.equal(next.coverage, "complete");
  assert.equal(next.eligibleSnapshot, false);
  assert.equal(next.counts?.disabled, 1);
  assert.equal(next.counts?.factorsNeedingRekey, 1);
  console.log(
    "PASS actual PostgreSQL retirement: complete repeatable-read snapshot, disabled/pending old factor blocks, RLS-filtered role never approves",
  );
} finally {
  await close();
}
