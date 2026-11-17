import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import {
  archiveSha256,
  authenticateArchive,
  sealArchive,
  assertSeparateRestore,
  dumpPlan,
} from "../lib/backup-policy";

if (
  process.env.GRAM_BACKUP_FIXTURE !== "owned-network-none" ||
  (await readFile("/proc/1/comm", "utf8")).trim() !== "postgres"
)
  throw new Error("Owned disposable container required");
// Fixed Unix socket only. Ignore every inherited PG*/DATABASE_URL value.
const env: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  PATH: "/usr/bin:/bin",
  HOME: "/tmp",
  PGHOST: "/var/run/postgresql",
  PGUSER: "postgres",
  PGDATABASE: "backup_fixture",
  PGPORT: "5432",
};
const run = (binary: string, args: string[], extra = {}) =>
  execFileSync("/usr/bin/" + binary, args, {
    env,
    stdio: ["pipe", "pipe", "pipe"],
    timeout: 30000,
    ...extra,
  });
const sql = (statement: string, database = "backup_fixture") =>
  run(
    "psql",
    ["-X", "-qAt", "--no-password", "-v", "ON_ERROR_STOP=1", "-d", database],
    { input: statement },
  )
    .toString()
    .trim();
const dir = await mkdtemp("/tmp/gram-backup-"),
  key = randomBytes(32);
const source = dir + "/source.dump",
  sealed = dir + "/sealed.gbbk",
  restored = dir + "/authenticated.dump";
try {
  assert.equal((await stat(dir)).mode & 0o777, 0o700);
  run("createdb", ["--no-password", "backup_fixture"]);
  sql(`CREATE TABLE products(id integer PRIMARY KEY, stock integer NOT NULL CHECK(stock >= 0));
    CREATE TABLE orders(id integer PRIMARY KEY, product_id integer REFERENCES products(id), quantity integer NOT NULL CHECK(quantity > 0));
    INSERT INTO products VALUES(1,7),(2,10);
    INSERT INTO orders VALUES(1,1,2),(2,2,1),(3,1,1);
    ALTER TABLE orders ENABLE ROW LEVEL SECURITY;`);
  sql(`CREATE SCHEMA auth; CREATE TABLE auth.synthetic_users(id int); INSERT INTO auth.synthetic_users VALUES(1);
    CREATE SCHEMA storage; CREATE TABLE storage.synthetic_objects(id int); INSERT INTO storage.synthetic_objects VALUES(1);
    CREATE SCHEMA custom_fixture; CREATE TABLE custom_fixture.excluded(id int);`);
  const snapshot = (db: string) =>
    sql(
      `SELECT
    (SELECT count(*) FROM products)||':'||(SELECT count(*) FROM orders)||':'||
    (SELECT count(*) FROM information_schema.columns WHERE table_schema='public')||':'||
    (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace)||':'||
    (SELECT relrowsecurity FROM pg_class WHERE oid='orders'::regclass);`,
      db,
    );
  const before = snapshot("backup_fixture");
  const target = {
    project: "a".repeat(20),
    host: `db.${"a".repeat(20)}.supabase.co`,
    database: "postgres",
    user: "backup_reader",
  };
  const pem = await readFile("tests/fixtures/backup-synthetic-ca.pem", "utf8");
  const plan = dumpPlan(
    target,
    {
      file: "/run/gram-backup/ca",
      pem,
      sha256: createHash("sha256").update(pem).digest("hex"),
      host: target.host,
    },
    "/run/gram-backup/pass",
  );
  const readOnlyEnv = { ...env, PGOPTIONS: plan.env.PGOPTIONS };
  assert.throws(() =>
    run(
      "psql",
      ["-X", "-v", "ON_ERROR_STOP=1", "-c", "CREATE TABLE forbidden(id int)"],
      { env: readOnlyEnv },
    ),
  );
  run("pg_dump", [...plan.args, "--file=" + source], { env: readOnlyEnv });
  sql(`CREATE ROLE synthetic_scope_reader; GRANT CONNECT ON DATABASE backup_fixture TO synthetic_scope_reader;
    GRANT USAGE ON SCHEMA public TO synthetic_scope_reader;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO synthetic_scope_reader;`);
  assert.throws(() =>
    run("pg_dump", [...plan.args, "--file=" + dir + "/rls-denied.dump"], {
      env: { ...readOnlyEnv, PGUSER: "synthetic_scope_reader" },
    }),
  );
  const plainHash = await archiveSha256(source);
  const encryptedHash = await sealArchive(source, sealed, key);
  await rm(source);
  assert.equal((await stat(sealed)).mode & 0o777, 0o600);
  await authenticateArchive(sealed, restored, key, encryptedHash);
  assert.equal(await archiveSha256(restored), plainHash);
  // Inspect schema and data separately without exposing SQL or rows to logs.
  run("pg_restore", ["--list", restored]);
  run("pg_restore", ["--schema-only", "--file=/dev/null", restored]);
  run("pg_restore", ["--data-only", "--file=/dev/null", restored]);
  const original = await readFile(sealed);
  for (const variant of [
    "tampered",
    "truncated",
    "wrong-key",
    "bad-checksum",
  ]) {
    const candidate = dir + "/" + variant,
      scratch = candidate + ".dump";
    const bytes = Buffer.from(original);
    if (variant === "tampered") bytes[22] ^= 1;
    await writeFile(
      candidate,
      variant === "truncated" ? bytes.subarray(0, bytes.length - 8) : bytes,
      { mode: 0o600 },
    );
    await assert.rejects(
      authenticateArchive(
        candidate,
        scratch,
        variant === "wrong-key" ? randomBytes(32) : key,
        variant === "bad-checksum"
          ? "0".repeat(64)
          : await archiveSha256(candidate),
      ),
    );
    await assert.rejects(stat(scratch), { code: "ENOENT" });
    // No database destination is selected for an unauthenticated archive.
    assert.throws(() => run("pg_restore", ["--list", scratch]));
    assert.throws(() => run("pg_restore", ["--list", candidate]));
    assert.equal(snapshot("backup_fixture"), before);
  }
  assert.throws(() =>
    assertSeparateRestore(target, { ...target, user: "other" }),
  );
  assertSeparateRestore(target, {
    ...target,
    project: "b".repeat(20),
    host: "owned-disposable",
  });
  run("createdb", ["--no-password", "backup_restore"]);
  sql("DROP SCHEMA public", "backup_restore"); // Empty owned destination only; never source.
  run("pg_restore", [
    "--exit-on-error",
    "--single-transaction",
    "--no-owner",
    "--no-acl",
    "-d",
    "backup_restore",
    restored,
  ]);
  assert.equal(
    sql(
      "SELECT count(*) FROM pg_namespace WHERE nspname IN ('auth','storage','custom_fixture')",
      "backup_restore",
    ),
    "0",
  );
  assert.equal(sql("SELECT count(*) FROM auth.synthetic_users"), "1");
  assert.equal(snapshot("backup_restore"), before);
  assert.equal(before, "2:3:5:5:true");
  for (const statement of [
    "INSERT INTO orders VALUES(9,999,1)",
    "INSERT INTO products VALUES(1,1)",
    "INSERT INTO products VALUES(9,-1)",
    "INSERT INTO orders VALUES(9,1,0)",
  ])
    assert.throws(() => sql(statement, "backup_restore"));
  assert.equal(snapshot("backup_restore"), before);
  console.log(
    "PASS synthetic PostgreSQL 17: read-only custom dump; SHA256/GCM authentication; corruption/truncation/wrong-key refusal; public-only scope, managed/custom exclusion; separate restore; structure/counts/PK/FK/CHECK/RLS",
  );
} finally {
  key.fill(0);
  await rm(dir, { recursive: true, force: true });
  await assert.rejects(stat(dir), { code: "ENOENT" });
}
