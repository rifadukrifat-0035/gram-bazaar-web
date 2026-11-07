import { spawnSync } from "node:child_process";
import { migrationStatus, readMigrationFiles } from "../lib/migration-plan";
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { initialize, query, transaction, close, database } from "../lib/db";
import { recoveryCodeHashV2 } from "../lib/mfa";

const URL_SOURCE = "postgresql://postgres@localhost/postgres?host=/var/run/postgresql";
const URL_RESTORE = "postgresql://postgres@localhost/r6_restore?host=/var/run/postgresql";
const mode = process.env.R6_PG_MODE;
const expectedUrl = mode === "upgrade" ? URL_SOURCE : mode === "restore" ? URL_RESTORE : "";
if (process.env.R6_PG_DISPOSABLE !== "owned-network-none" ||
    process.env.NODE_ENV !== "test" ||
    process.env.E2E_ISOLATED ||
    process.env.DATABASE_URL !== expectedUrl) {
  throw new Error("R6 verification requires an owned network-disabled disposable PostgreSQL database");
}
const files = (await readdir("migrations")).filter((x) => x.endsWith(".sql")).sort();
const expectedCount = files.length;
// Synthetic fixture only. The new version-prefixed HMAC must survive the
// real PostgreSQL migration ledger and a complete pg_dump/pg_restore.
const versionedHash = recoveryCodeHashV2(
  "r6_legacy_user", "ABCDEFGH-ABCDEFGH-ABCDEFGH-ABCDEFGH",
  Buffer.alloc(32, 0x3d),
);
assert(versionedHash.length > 64);
async function assertSnapshot() {
  const migrations = await query("SELECT filename,checksum FROM schema_migrations ORDER BY filename");
  assert.equal(migrations.rows.length, expectedCount);
  assert.deepEqual(migrations.rows.map((r: any) => r.filename), files);
  assert(migrations.rows.every((r: any) => /^[a-f0-9]{64}$/.test(r.checksum)));
  const user = (await query("SELECT id,role FROM users WHERE id='r6_legacy_user'")).rows[0];
  assert.deepEqual(user, { id: "r6_legacy_user", role: "customer" });
  const product = (await query(
    "SELECT id,stock,reserved,image,gallery FROM products WHERE id='r6_legacy_product'"
  )).rows[0];
  assert.equal(product.stock, 2000);
  assert.equal(product.reserved, 500);
  assert.equal(product.image, "/liquid.svg");
  assert.deepEqual(product.gallery, [{ url: "/mango.svg" }]);
  const order = (await query(
    "SELECT id,user_id,total FROM orders WHERE id='GB-R6-LEGACY'"
  )).rows[0];
  assert.equal(order.user_id, user.id);
  assert.equal(order.total, 15000);
  const session = (await query(
    "SELECT s.user_id FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token='r6-legacy-session'"
  )).rows[0];
  assert.equal(session.user_id, user.id);
  const policy = await query(
    "SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('users','sessions','orders','products')"
  );
  assert.equal(policy.rows.length, 4);
  assert(policy.rows.every((r: any) => r.relrowsecurity === true));
  const mfaTables = await query(
    "SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('staff_mfa','mfa_challenges','mfa_recovery_codes')"
  );
  assert.equal(mfaTables.rows.length,3);
  assert(mfaTables.rows.every((r: any) => r.relrowsecurity === true));
  const column = await query(
    "SELECT column_name FROM information_schema.columns WHERE table_name='sessions' AND column_name='mfa_verified_at'"
  );
  assert.equal(column.rows.length,1);
  const factor = (await query(
    "SELECT enabled,last_step FROM staff_mfa WHERE user_id='r6_legacy_user'"
  )).rows[0];
  assert.equal(factor.enabled,true);
  assert.equal(Number(factor.last_step),40);
  const persisted = await query(
    "SELECT code_hash FROM mfa_recovery_codes WHERE user_id='r6_legacy_user' AND code_hash=$1",
    ["f".repeat(64)],
  );
  assert.equal(persisted.rows.length,1);
  const versioned = await query(
    "SELECT code_hash FROM mfa_recovery_codes WHERE user_id=$1 AND code_hash=$2",
    ["r6_legacy_user",versionedHash],
  );
  assert.equal(versioned.rows.length,1);
}
try {
  if (mode === "upgrade") {
    const plan=await migrationStatus(await database(),await readMigrationFiles());
    assert.equal(plan.legacyDatabase,true);
    assert.equal(plan.applied,0);
    const invoke=(args:string[],url:string|undefined=expectedUrl)=>spawnSync(process.execPath,["--import","tsx","scripts/migrate.ts",...args],{env:{...process.env,MIGRATION_DATABASE_URL:url},encoding:"utf8",timeout:30000});
    const status=invoke(["--status"]);assert.equal(status.status,0,status.stderr);
    assert.equal(JSON.parse(status.stdout).legacyDatabase,true);
    const refused=invoke(["--apply","--approval-ref=R6_DISPOSABLE_FIXTURE"]);assert.equal(refused.status,1);
    assert.match(refused.stderr,/reviewed adoption/);
    assert.equal((await query("SELECT to_regclass('public.schema_migrations') AS ledger")).rows[0].ledger,null);
    const applied=invoke(["--apply","--adopt-legacy","--approval-ref=R6_DISPOSABLE_FIXTURE"]);assert.equal(applied.status,0,applied.stderr);
    assert.equal(JSON.parse(applied.stdout).demoSeeded,false);assert.equal(JSON.parse(applied.stdout).ownerProvisioned,false);
    console.log("PASS real maintenance CLI: read-only status, legacy adoption refusal, explicit approved fixture apply without demo or owner changes");
    await initialize(); // compatibility after the approved fixture CLI adoption
    await query(
      "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES($1,$2) ON CONFLICT DO NOTHING",
      ["r6_legacy_user",versionedHash],
    );
    await assertSnapshot();
    await initialize(); // no reapplication or data loss
    await Promise.all([initialize(), initialize()]); // independent pg.Pool connections
    await assertSnapshot();
    // Checksum tampering must fail closed rather than replay SQL.
    const previous = (await query(
      "SELECT checksum FROM schema_migrations WHERE filename='001_initial.sql'"
    )).rows[0].checksum;
    await query(
      "UPDATE schema_migrations SET checksum='tampered' WHERE filename='001_initial.sql'"
    );
    try {
      await assert.rejects(() => initialize(), /Migration checksum mismatch: 001_initial.sql/);
    } finally {
      await query(
        "UPDATE schema_migrations SET checksum=$1 WHERE filename='001_initial.sql'", [previous]
      );
    }
    await query("INSERT INTO schema_migrations(filename,checksum) VALUES('999_future.sql','synthetic')");
    try { await assert.rejects(initialize(),/unknown or newer/); }
    finally { await query("DELETE FROM schema_migrations WHERE filename='999_future.sql'"); }
    const gapFile=(await readMigrationFiles())[1].filename;
    const gapRow=(await query("DELETE FROM schema_migrations WHERE filename=$1 RETURNING filename,checksum,applied_at",[gapFile])).rows[0];
    assert(gapRow);
    try {
      await assert.rejects(initialize(),/contiguous prefix/);
      const deniedGap=invoke(["--status"]);
      assert.equal(deniedGap.status,1);assert.match(deniedGap.stderr,/contiguous prefix/);
    } finally {
      await query("INSERT INTO schema_migrations(filename,checksum,applied_at) VALUES($1,$2,$3)",[gapRow.filename,gapRow.checksum,gapRow.applied_at]);
    }
    // A single-use recovery code is protected against concurrent consumption
    // across independent real PostgreSQL pool connections.
    await query(
      "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES('r6_legacy_user',$1)",
      ["a".repeat(64)],
    );
    const consumed = await Promise.all([
      query("DELETE FROM mfa_recovery_codes WHERE user_id='r6_legacy_user' AND code_hash=$1 RETURNING code_hash",["a".repeat(64)]),
      query("DELETE FROM mfa_recovery_codes WHERE user_id='r6_legacy_user' AND code_hash=$1 RETURNING code_hash",["a".repeat(64)]),
    ]);
    assert.equal(consumed[0].rows.length+consumed[1].rows.length,1);
    // A failed DDL transaction must leave no partial table.
    await assert.rejects(async () => transaction(async (tx) => {
      await tx.query("CREATE TABLE r6_failed_transaction (id int)");
      throw new Error("intentional rollback");
    }), /intentional rollback/);
    assert.equal((await query("SELECT to_regclass('public.r6_failed_transaction') AS t")).rows[0].t, null);
    await assertSnapshot();
    console.log("PASS real PostgreSQL: pre-ledger upgrade, repeat, concurrent advisory locks, checksum rejection, rollback, existing orders/products/RLS");
  } else {
    await assertSnapshot();
    await initialize(); // restored ledger remains compatible with the same files
    await assertSnapshot();
    console.log("PASS real PostgreSQL: pg_dump/pg_restore retained migration ledger, legacy data, foreign keys and RLS");
  }
} finally {
  await close();
}
