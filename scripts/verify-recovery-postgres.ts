import assert from "node:assert/strict";
import {
  acceptSyntheticRecovery,
  type SyntheticRecoveryEvidence,
} from "../lib/recovery-evidence";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  readFile,
  readdir,
  mkdtemp,
  rm,
  writeFile,
  stat,
} from "node:fs/promises";
import {
  archiveSha256,
  sealArchive,
  authenticateArchive,
} from "../lib/backup-policy";

// Invoked only within our owned container. No URL, target, .env or credential input.
assert.equal((await readFile("/proc/1/comm", "utf8")).trim(), "postgres");
assert.equal(process.argv.length, 2);
assert.deepEqual(await readdir("/sys/class/net"), ["lo"]);
assert.match(
  await readFile("/proc/mounts", "utf8"),
  /\S+ \/var\/lib\/postgresql\/data tmpfs /,
);
const env: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  PATH: "/usr/bin:/bin",
  HOME: "/tmp",
  PGHOST: "/var/run/postgresql",
  PGPORT: "5432",
  PGUSER: "postgres",
};
const run = (bin: string, args: string[], input?: string) =>
  execFileSync("/usr/bin/" + bin, args, {
    env,
    input,
    stdio: ["pipe", "pipe", "pipe"],
    timeout: 30000,
  })
    .toString()
    .trim();
const sql = (db: string, s: string) =>
  run(
    "psql",
    ["-X", "-qAt", "--no-password", "-v", "ON_ERROR_STOP=1", "-d", db],
    s,
  );
const create = (db: string) => run("createdb", ["--no-password", db]);
const catalogSql = await readFile(
  "tests/fixtures/recovery/catalog.sql",
  "utf8",
);
const catalog = (db: string) => JSON.parse(sql(db, catalogSql));
const names = (await readdir("migrations"))
  .filter((f) => /^\d{3}_.*\.sql$/.test(f))
  .sort();
assert.deepEqual(
  names.map((f) => Number(f.slice(0, 3))),
  Array.from({ length: 16 }, (_, i) => i + 1),
);
const migrations = await Promise.all(
  names.map(async (filename) => {
    const source = await readFile("migrations/" + filename, "utf8");
    return {
      filename,
      sha256: createHash("sha256").update(source).digest("hex"),
      source,
    };
  }),
);
const apply = (db: string, first = 0, last = 16) => {
  for (const m of migrations.slice(first, last))
    sql(db, "BEGIN;\n" + m.source + "\nCOMMIT;");
};
const passed: string[] = [];
const check = (name: string, fn: () => void) => {
  fn();
  passed.push(name);
};
const dir = await mkdtemp("/tmp/gram-recovery-");
const key = randomBytes(32); // Ephemeral synthetic test bytes, never operational key material.
try {
  assert.equal(
    sql("postgres", "SELECT current_setting('server_version_num')::int/10000"),
    "17",
  );
  sql(
    "postgres",
    "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE recovery_intruder NOLOGIN;",
  );
  create("recovery_source");
  apply("recovery_source");
  const expected = catalog("recovery_source");
  const evidence = (catalog: unknown): SyntheticRecoveryEvidence => ({
    formatVersion: 1,
    scope: "public-application",
    migrationFiles: migrations.map(({ filename, sha256 }) => ({
      filename,
      sha256,
    })),
    catalog,
  });
  const accept = (actual: unknown, reference: unknown) =>
    acceptSyntheticRecovery(evidence(actual), evidence(reference));
  check("target inventory and RLS", () => {
    assert.equal(expected.tables.length, 23);
    assert(
      expected.tables.every(
        (t: { rls: boolean; policies: unknown[]; triggers: unknown[] }) =>
          t.rls && !t.policies.length && !t.triggers.length,
      ),
    );
    assert.equal(
      sql(
        "recovery_source",
        "SELECT to_regclass('public.schema_migrations') IS NULL",
      ),
      "t",
    );
  });
  // Migration-era fixture is deliberately NOT claimed to reproduce the live legacy columns.
  create("recovery_legacy");
  apply("recovery_legacy", 0, 3);
  sql(
    "recovery_legacy",
    `INSERT INTO users(id,email,name,password) VALUES('synthetic-user','synthetic@example.test','Synthetic','fixture-only');
    INSERT INTO categories VALUES('synthetic-category','Synthetic','Synthetic');
    INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,stock) VALUES('synthetic-product','fixture-sku','Synthetic','Synthetic','','','synthetic-category',100,10);
    INSERT INTO orders(id,token_hash,request_key,request_hash,user_id,customer,items,subtotal,shipping,total,method,status)
      VALUES('synthetic-order','fixture-hash','fixture-request','fixture-hash','synthetic-user','{}','[]',100,0,100,'cod','delivered');
    INSERT INTO inventory(id,product_id,order_id,delta,kind) VALUES('synthetic-inventory','synthetic-product','synthetic-order',-2,'sale');`,
  );
  const rows = (db: string) =>
    sql(
      db,
      `SELECT jsonb_build_object('orders',(SELECT jsonb_agg(to_jsonb(o) ORDER BY id) FROM orders o),
    'inventory',(SELECT jsonb_agg(to_jsonb(i) ORDER BY id) FROM inventory i),'products',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM products p))`,
    );
  const legacyRows = JSON.parse(rows("recovery_legacy"));
  const legacyCatalog = catalog("recovery_legacy");
  run("pg_dump", [
    "--no-password",
    "--format=custom",
    "--schema=public",
    "--file=" + dir + "/legacy.dump",
    "recovery_legacy",
  ]);
  const checksum = await sealArchive(
    dir + "/legacy.dump",
    dir + "/sealed",
    key,
  );
  await authenticateArchive(
    dir + "/sealed",
    dir + "/authenticated",
    key,
    checksum,
  );
  assert.equal(
    await archiveSha256(dir + "/authenticated"),
    await archiveSha256(dir + "/legacy.dump"),
  );
  create("recovery_restored");
  assert.notEqual("recovery_restored", "recovery_legacy");
  sql("recovery_restored", "DROP SCHEMA public"); // Newly created empty destination only.
  run("pg_restore", [
    "--no-password",
    "--exit-on-error",
    "--single-transaction",
    "-d",
    "recovery_restored",
    dir + "/authenticated",
  ]);
  check(
    "public export and separate restore: exact schema, PK/FK/unique/check/index/RLS/ACL/default privileges and rows",
    () => {
      accept(catalog("recovery_restored"), legacyCatalog);
      assert.deepEqual(JSON.parse(rows("recovery_restored")), legacyRows);
      assert.equal(legacyCatalog.tables.length, 15);
      assert.equal(
        legacyCatalog.tables.flatMap((t: { indexes: unknown[] }) => t.indexes)
          .length,
        22,
      );
      assert.equal(
        legacyCatalog.tables
          .flatMap((t: { constraints: { kind: string }[] }) => t.constraints)
          .filter((c: { kind: string }) => c.kind === "f").length,
        9,
      );
    },
  );
  check("constraint enforcement after restore", () => {
    for (const s of [
      "INSERT INTO categories VALUES('synthetic-category','','')",
      "INSERT INTO users(id,email,name,password) VALUES('other','synthetic@example.test','','')",
      "UPDATE products SET stock=-1",
      "UPDATE orders SET user_id='absent'",
      "INSERT INTO reviews VALUES('r','absent','synthetic-user','synthetic-product',5,'x','pending',now())",
      "INSERT INTO reviews VALUES('r','synthetic-order','synthetic-user','synthetic-product',0,'x','pending',now())",
    ])
      assert.throws(() => sql("recovery_restored", s));
    assert.deepEqual(JSON.parse(rows("recovery_restored")), legacyRows);
  });
  check("public roles cannot read or mutate restored application data", () => {
    for (const role of ["anon", "authenticated", "recovery_intruder"])
      for (const table of legacyCatalog.tables)
        for (const action of [
          `SELECT * FROM public.${table.name}`,
          `DELETE FROM public.${table.name}`,
        ])
          assert.throws(() =>
            sql("recovery_restored", `SET ROLE ${role}; ${action}`),
          );
    // Test RLS independently of missing grants, rolling back all fixture grants.
    assert.equal(
      sql(
        "recovery_restored",
        `BEGIN; GRANT USAGE ON SCHEMA public TO anon; GRANT SELECT ON orders TO anon;
      SET ROLE anon; SELECT count(*) FROM orders; ROLLBACK;`,
      ),
      "0",
    );
  });
  check(
    "synthetic non-destructive dry-run preserves old fields and FK invariants without ledger",
    () => {
      apply("recovery_restored", 3);
      accept(catalog("recovery_restored"), expected);
      const after = JSON.parse(rows("recovery_restored"));
      for (const table of ["orders", "inventory", "products"])
        for (const old of legacyRows[table]) {
          const current = after[table].find(
            (r: { id: string }) => r.id === old.id,
          );
          assert(current);
          for (const [field, value] of Object.entries(old))
            assert.deepEqual(current[field], value);
        }
      assert.equal(
        sql("recovery_restored", "SELECT review_status FROM orders"),
        "legacy",
      );
      assert.equal(
        sql(
          "recovery_restored",
          "SELECT count(*) FROM inventory i JOIN products p ON p.id=i.product_id JOIN orders o ON o.id=i.order_id",
        ),
        "1",
      );
      assert.equal(
        sql(
          "recovery_restored",
          "SELECT to_regclass('schema_migrations') IS NULL",
        ),
        "t",
      );
    },
  );
  check(
    "full target export and isolated restore preserves schema and upgraded synthetic rows",
    () => {
      const before = rows("recovery_restored");
      run("pg_dump", [
        "--no-password",
        "--format=custom",
        "--schema=public",
        "--file=" + dir + "/target.dump",
        "recovery_restored",
      ]);
      create("recovery_target_restored");
      sql("recovery_target_restored", "DROP SCHEMA public");
      run("pg_restore", [
        "--no-password",
        "--exit-on-error",
        "--single-transaction",
        "-d",
        "recovery_target_restored",
        dir + "/target.dump",
      ]);
      accept(catalog("recovery_target_restored"), expected);
      assert.equal(rows("recovery_target_restored"), before);
      assert.equal(rows("recovery_restored"), before);
    },
  );
  check(
    "incomplete scope and incompatible schema cannot pass exact catalog acceptance",
    () => {
      assert.throws(() => accept(legacyCatalog, expected));
      assert.throws(() =>
        acceptSyntheticRecovery(
          { ...evidence(expected), formatVersion: 2 },
          evidence(expected),
        ),
      );
      assert.throws(() =>
        acceptSyntheticRecovery(
          { ...evidence(expected), migrationFiles: [] },
          evidence(expected),
        ),
      );
      create("recovery_incomplete");
      sql("recovery_incomplete", "DROP SCHEMA public");
      run("pg_dump", [
        "--no-password",
        "--format=custom",
        "--table=public.orders",
        "--file=" + dir + "/partial.dump",
        "recovery_legacy",
      ]);
      assert.throws(() =>
        run("pg_restore", [
          "--no-password",
          "--exit-on-error",
          "--single-transaction",
          "-d",
          "recovery_incomplete",
          dir + "/partial.dump",
        ]),
      );
      assert.throws(() =>
        accept(catalog("recovery_incomplete"), legacyCatalog),
      );
      sql("recovery_restored", "ALTER TABLE products DROP COLUMN gallery");
      assert.throws(() => accept(catalog("recovery_restored"), expected));
    },
  );
  check("wrong ownership and privilege drift detected", () => {
    sql(
      "recovery_legacy",
      "BEGIN; ALTER TABLE orders OWNER TO recovery_intruder; COMMIT;",
    );
    assert.throws(() => accept(catalog("recovery_legacy"), legacyCatalog));
    sql(
      "recovery_legacy",
      "ALTER TABLE orders OWNER TO postgres; GRANT USAGE ON SCHEMA public TO anon; GRANT SELECT ON orders TO anon;",
    );
    assert.throws(() => accept(catalog("recovery_legacy"), legacyCatalog));
  });
  check("missing extension dependency makes isolated restore fail", () => {
    create("recovery_extension_source");
    create("recovery_extension_target");
    sql(
      "recovery_extension_source",
      `CREATE SCHEMA extensions; CREATE EXTENSION hstore WITH SCHEMA extensions;
      CREATE TABLE public.extension_probe(id integer PRIMARY KEY, value extensions.hstore);`,
    );
    run("pg_dump", [
      "--no-password",
      "--format=custom",
      "--schema=public",
      "--file=" + dir + "/extension.dump",
      "recovery_extension_source",
    ]);
    sql("recovery_extension_target", "DROP SCHEMA public");
    assert.throws(() =>
      run("pg_restore", [
        "--no-password",
        "--exit-on-error",
        "--single-transaction",
        "-d",
        "recovery_extension_target",
        dir + "/extension.dump",
      ]),
    );
    assert.equal(
      sql(
        "recovery_extension_target",
        "SELECT to_regclass('public.extension_probe') IS NULL",
      ),
      "t",
    );
  });
  check(
    "migration015 conflicting courier records fail without deleting rows",
    () => {
      create("recovery_conflict");
      apply("recovery_conflict", 0, 14);
      sql(
        "recovery_conflict",
        `INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,method) VALUES('o','x','x','x','{}','[]',1,0,1,'cod');
       INSERT INTO courier_bookings(id,order_id,idempotency_key,actor,booking_state) VALUES('a','o','a','synthetic','confirmed'),('b','o','b','synthetic','confirmed');`,
      );
      assert.throws(() => apply("recovery_conflict", 14, 15));
      assert.equal(
        sql("recovery_conflict", "SELECT count(*) FROM courier_bookings"),
        "2",
      );
    },
  );
  const encrypted = await readFile(dir + "/sealed");
  for (const variant of ["corrupt", "truncated"]) {
    const bytes = Buffer.from(encrypted);
    bytes[22] ^= 1;
    await writeFile(
      dir + "/" + variant,
      variant === "corrupt" ? bytes : encrypted.subarray(0, -8),
      { mode: 0o600 },
    );
    await assert.rejects(
      authenticateArchive(
        dir + "/" + variant,
        dir + "/" + variant + ".plain",
        key,
        await archiveSha256(dir + "/" + variant),
      ),
    );
    await assert.rejects(stat(dir + "/" + variant + ".plain"), {
      code: "ENOENT",
    });
  }
  passed.push(
    "authenticated archive and corrupt/incomplete ciphertext refusal before restore",
  );
  // Serialize schema evidence only; synthetic rows and key bytes never leave tmpfs.
  console.log(
    JSON.stringify({
      passed,
      manifest: {
        formatVersion: 1,
        baseSha: "d3b8b633599993f639aa514bf1ffda293dfb8699",
        evidence:
          "network-none disposable PostgreSQL 17; fresh migrations, not live schema",
        migrationFiles: migrations.map(({ filename, sha256 }) => ({
          filename,
          sha256,
        })),
        expected,
        historicalComparison:
          "See STEP_3_2D9_RECONCILIATION_MATRIX.json; unknown legacy definitions must not be inferred from this fixture",
      },
    }),
  );
} finally {
  key.fill(0);
  await rm(dir, { recursive: true, force: true });
}
