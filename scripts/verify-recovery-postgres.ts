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
    "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE recovery_intruder NOLOGIN; CREATE ROLE service_role NOLOGIN;",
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
    INSERT INTO orders(id,token_hash,request_key,request_hash,user_id,customer,items,subtotal,shipping,total,method,status)
      VALUES('synthetic-pending','fixture-hash','fixture-pending','fixture-hash','synthetic-user','{}','[]',100,0,100,'cod','ready');
    INSERT INTO inventory(id,product_id,order_id,delta,kind) VALUES('synthetic-inventory','synthetic-product','synthetic-order',-2,'sale');
    UPDATE products SET reserved=3;
    GRANT SELECT ON orders, products TO service_role;`,
  );
  const rows = (db: string) =>
    sql(
      db,
      `SELECT jsonb_build_object('orders',(SELECT jsonb_agg(to_jsonb(o) ORDER BY id) FROM orders o),
    'inventory',(SELECT jsonb_agg(to_jsonb(i) ORDER BY id) FROM inventory i),'products',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM products p))`,
    );
  const legacyRows = JSON.parse(rows("recovery_legacy"));
  const legacyCatalog = catalog("recovery_legacy");
  const audit = JSON.parse(
    await readFile("docs/STEP_3_2D10_CATALOG_EVIDENCE.json", "utf8"),
  );
  type Table = {
    name: string;
    acl: string;
    rls: boolean;
    forceRls: boolean;
    columns: { name: string }[];
    indexes: { name: string }[];
    constraints: { name: string; kind: string }[];
  };
  const legacyTables: Table[] = legacyCatalog.tables;
  const targetTables: Table[] = expected.tables;
  const missingObjects = (group: "columns" | "constraints" | "indexes") =>
    Object.fromEntries(
      legacyTables.flatMap((table) => {
        const target = targetTables.find(
          (target) => target.name === table.name,
        );
        assert(target);
        const missing = target[group]
          .filter(
            (entry) => !table[group].some((old) => old.name === entry.name),
          )
          .map((entry) => entry.name)
          .sort();
        return missing.length ? [[table.name, missing]] : [];
      }),
    );
  check(
    "synthetic legacy shape covers all historical gaps and aggregate counts",
    () => {
      const constraints = legacyTables.flatMap((table) => table.constraints);
      assert.deepEqual(
        {
          tables: legacyTables.length,
          columns: legacyTables.flatMap((table) => table.columns).length,
          primaryKeys: constraints.filter((entry) => entry.kind === "p").length,
          foreignKeys: constraints.filter((entry) => entry.kind === "f").length,
          indexes: legacyTables.flatMap((table) => table.indexes).length,
          constraints: constraints.length,
        },
        audit.counts,
      );
      assert.deepEqual(
        targetTables
          .filter(
            (table) => !legacyTables.some((old) => old.name === table.name),
          )
          .map((table) => table.name),
        audit.missingTables,
      );
      assert.deepEqual(missingObjects("columns"), audit.missingColumns);
      assert.deepEqual(missingObjects("indexes"), audit.missingIndexes);
      assert.deepEqual(missingObjects("constraints"), audit.missingConstraints);
    },
  );
  // The fixture grant is representative. The audit did not supply a Supabase ACL baseline.
  const transitioned = {
    ...expected,
    tables: targetTables.map((table) => ({
      ...table,
      acl:
        legacyTables.find((old) => old.name === table.name)?.acl ?? table.acl,
    })),
  };
  const advanceLegacyFixture = (db: string) => {
    accept(catalog(db), legacyCatalog);
    apply(db, 3);
  };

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
      advanceLegacyFixture("recovery_restored");
      accept(catalog("recovery_restored"), transitioned);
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
        sql(
          "recovery_restored",
          "SELECT id, review_status, review_revision, review_history FROM orders ORDER BY id",
        ),
        "synthetic-order|legacy|0|[]\nsynthetic-pending|pending|0|[]",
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
    "transition refusal on repeat preserves rows, catalog and no ledger",
    () => {
      const before = rows("recovery_restored");
      assert.throws(
        () => advanceLegacyFixture("recovery_restored"),
        /catalog mismatch/,
      );
      assert.equal(rows("recovery_restored"), before);
      accept(catalog("recovery_restored"), transitioned);
    },
  );
  check("raw SQL replay is stable for known synthetic rows", () => {
    const before = rows("recovery_restored");
    apply("recovery_restored", 3);
    assert.equal(rows("recovery_restored"), before);
    accept(catalog("recovery_restored"), transitioned);
  });
  check(
    "new tables enforce identity, deduplication and foreign key integrity",
    () => {
      const db = "recovery_restored";
      sql(
        db,
        `
      INSERT INTO courier_bookings(id,order_id,idempotency_key,actor,booking_state)
        VALUES('fixture-booking','synthetic-order','fixture-booking-key','fixture','confirmed');
      INSERT INTO notification_outbox(id,event_key,kind,channel,status)
        VALUES('fixture-event','fixture-key','fixture','internal','recorded');
      INSERT INTO privacy_requests(id,user_id,kind) VALUES('fixture-privacy','synthetic-user','correct_data');
      INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES('synthetic-user','fixture-code');
    `,
      );
      for (const statement of [
        "INSERT INTO courier_bookings(id,order_id,idempotency_key,actor) VALUES('other','synthetic-order','fixture-booking-key','fixture')",
        "INSERT INTO courier_bookings(id,order_id,idempotency_key,actor,booking_state) VALUES('other','synthetic-order','other','fixture','confirmed')",
        "INSERT INTO courier_booking_commands(key,order_id,booking_id,actor,request_hash) VALUES('00000000-0000-0000-0000-000000000001','synthetic-pending','fixture-booking','fixture','fixture')",
        "INSERT INTO notification_outbox(id,event_key,kind,channel,status) VALUES('other','fixture-key','fixture','internal','recorded')",
        "INSERT INTO privacy_requests(id,user_id,kind) VALUES('other','synthetic-user','correct_data')",
        "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES('synthetic-user','fixture-code')",
        "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES('missing','fixture-code')",
      ])
        assert.throws(() => sql(db, statement));
      for (const table of targetTables) {
        assert(table.rls && !table.forceRls);
        for (const role of ["anon", "authenticated", "recovery_intruder"])
          assert.throws(() =>
            sql(
              db,
              `SET ROLE ${role}; SELECT count(*) FROM public.${table.name}`,
            ),
          );
      }
      assert.equal(
        sql(
          db,
          `SELECT has_table_privilege('service_role','orders','SELECT'),
      has_table_privilege('service_role','products','SELECT'),
      has_table_privilege('service_role','staff_mfa','SELECT')`,
        ),
        "t|t|f",
      );
    },
  );
  check(
    "incompatible existing quantity or shipping weight rejects the migration atomically",
    () => {
      const db = "recovery_invalid";
      create(db);
      apply(db, 0, 6);
      sql(
        db,
        `ALTER TABLE products ADD COLUMN min_quantity integer NOT NULL DEFAULT 45;
      ALTER TABLE products ADD COLUMN max_quantity integer NOT NULL DEFAULT 1;
      INSERT INTO products(id,sku,en,bn,description_en,description_bn,price,stock)
      VALUES('fixture','fixture','','','','',100,10);`,
      );
      const invalidQuantity = catalog(db);
      assert.throws(() => apply(db, 6, 7), /products_quantity_rules/);
      accept(catalog(db), invalidQuantity);
      assert.equal(
        sql(db, "SELECT min_quantity,max_quantity FROM products"),
        "45|1",
      );
      sql(
        db,
        "ALTER TABLE products DROP COLUMN min_quantity, DROP COLUMN max_quantity",
      );
      apply(db, 6, 15);
      sql(
        db,
        "ALTER TABLE products ADD COLUMN shipping_weight_grams integer; UPDATE products SET shipping_weight_grams=0",
      );
      const invalidWeight = catalog(db);
      assert.throws(() => apply(db, 15), /products_shipping_weight_positive/);
      accept(catalog(db), invalidWeight);
      assert.equal(sql(db, "SELECT shipping_weight_grams FROM products"), "0");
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
      accept(catalog("recovery_target_restored"), transitioned);
      assert.equal(rows("recovery_target_restored"), before);
      assert.equal(
        sql(
          "recovery_target_restored",
          "SELECT order_id,booking_state FROM courier_bookings",
        ),
        "synthetic-order|confirmed",
      );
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
      assert.throws(() => accept(catalog("recovery_restored"), transitioned));
    },
  );
  check(
    "same-named index and constraint definition drift cannot pass acceptance",
    () => {
      const db = "recovery_target_restored";
      sql(
        db,
        `DROP INDEX inventory_return_order;
      CREATE INDEX inventory_return_order ON inventory(product_id,order_id,kind);`,
      );
      assert.throws(
        () => accept(catalog(db), transitioned),
        /catalog mismatch/,
      );
      sql(
        db,
        `DROP INDEX inventory_return_order;
      CREATE INDEX inventory_return_order ON inventory(order_id,product_id,kind);`,
      );
      accept(catalog(db), transitioned);
      sql(
        db,
        `ALTER TABLE products DROP CONSTRAINT products_shipping_weight_positive,
      ADD CONSTRAINT products_shipping_weight_positive CHECK(shipping_weight_grams >= 0);`,
      );
      assert.throws(
        () => accept(catalog(db), transitioned),
        /catalog mismatch/,
      );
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
  check(
    "interrupted migration 007 rolls back atomically and restart preserves legacy rows",
    () => {
      const db = "recovery_restart";
      create(db);
      apply(db, 0, 3);
      sql(
        db,
        `INSERT INTO users(id,email,name,password) VALUES('restart-user','restart@example.test','Restart','fixture-only');
        INSERT INTO categories VALUES('restart-category','Restart','Restart');
        INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,stock)
          VALUES('restart-product','restart-sku','Restart','Restart','','','restart-category',100,10);
        INSERT INTO orders(id,token_hash,request_key,request_hash,user_id,customer,items,subtotal,shipping,total,method,status)
          VALUES('restart-order','restart-hash','restart-request','restart-hash','restart-user','{}','[]',100,0,100,'cod','delivered');
        INSERT INTO inventory(id,product_id,order_id,delta,kind)
          VALUES('restart-inventory','restart-product','restart-order',-2,'sale');`,
      );
      apply(db, 3, 6);
      const beforeCatalog = catalog(db);
      const beforeRows = JSON.parse(rows(db));
      assert.throws(() =>
        sql(db, "BEGIN;\\n" + migrations[6].source + "\\nSELECT 1/0;\\nCOMMIT;"),
      );
      assert.deepEqual(catalog(db), beforeCatalog, "failed migration must roll back all DDL");
      assert.deepEqual(JSON.parse(rows(db)), beforeRows, "failed migration must preserve existing rows");
      assert.equal(sql(db, "SELECT to_regclass('schema_migrations') IS NULL"), "t");

      // A new process applies the failed version and remaining prefix from the
      // last committed migration. No ledger repair or row deletion is allowed.
      apply(db, 6);
      accept(catalog(db), expected);
      const afterRows = JSON.parse(rows(db));
      for (const table of ["orders", "inventory", "products"])
        for (const oldRow of beforeRows[table]) {
          const current = afterRows[table].find((row: { id: string }) => row.id === oldRow.id);
          assert(current, `restart lost ${table} row ${oldRow.id}`);
          for (const [field, value] of Object.entries(oldRow))
            assert.deepEqual(current[field], value, `restart changed ${table}.${field}`);
        }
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
