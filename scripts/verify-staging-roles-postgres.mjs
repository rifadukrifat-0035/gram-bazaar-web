import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

const env = { ...process.env };
for (const key of ["DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_TLS", "DOCKER_TLS_VERIFY", "DOCKER_CERT_PATH"])
  delete env[key];
const name = "gram-staging-role-pg-" + randomUUID();
const docker = (args, options = {}) => execFileSync(
  "docker",
  ["--host=unix:///var/run/docker.sock", ...args],
  { encoding: "utf8", env, ...options },
);
const mount = (source, target) => [
  "--mount", `type=bind,src=${path.resolve(source)},dst=${target},readonly`,
];
let created = false;

try {
  docker(["run", "--detach", "--name", name, "--network", "none",
    "--tmpfs", "/var/lib/postgresql/data",
    "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
    ...["lib", "migrations", "node_modules", "package.json", "tsconfig.json"].flatMap(
      (entry) => mount(entry, "/app/" + entry),
    ),
    ...mount(process.execPath, "/runtime/node"),
    "postgres:17-bookworm"]);
  created = true;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      docker(["exec", name, "sh", "-c",
        'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres >/dev/null',
      ], { stdio: "ignore" });
      ready = true;
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  if (!ready) throw new Error("Disposable PostgreSQL failed to start");
  docker(["exec", "-i", "--workdir", "/app", "--env", "NODE_ENV=test",
    name, "/runtime/node", "--import", "tsx", "--input-type=module", "-"],
  { input: `
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { assertLeastPrivilegeRuntimeIdentity } from "./lib/db-connection.ts";
import { initialize } from "./lib/db.ts";
import { migrationStatus, readMigrationFiles } from "./lib/migration-plan.ts";
import { createOrder } from "./lib/orders.ts";
import { serviceReady } from "./lib/readiness.ts";
import { assertCourierVisibility, CourierVisibilityError } from "./lib/courier-safety.ts";

const pools = [];
const connect = (user) => {
  const pool = new Pool({
    host: "/var/run/postgresql", port: 5432, database: "postgres", user,
    ssl: false, max: 1, connectionTimeoutMillis: 5000,
  });
  pools.push(pool);
  return pool;
};
const denied = (db, sql) => assert.rejects(db.query(sql), { code: "42501" }, sql);
const runtime = connect("gram_runtime");
const migrator = connect("postgres");
try {
  await migrator.query(\`
    CREATE ROLE anon LOGIN;
    CREATE ROLE authenticated LOGIN;
    CREATE ROLE gram_checkout NOLOGIN;
    CREATE ROLE gram_runtime LOGIN IN ROLE gram_checkout;
    REVOKE TEMPORARY ON DATABASE postgres FROM PUBLIC;
  \`);
  const files = await readMigrationFiles();
  assert.deepEqual(files.map(({ filename }) => Number(filename.slice(0, 3))),
    Array.from({ length: 16 }, (_, index) => index + 1));
  await initialize(migrator);
  assert.deepEqual(await migrationStatus(migrator, files),
    { applied: 16, legacyDatabase: false, pending: [] });
  const { rows: tables } = await migrator.query(\`
    SELECT relname, relrowsecurity
    FROM pg_class JOIN pg_namespace ON relnamespace = pg_namespace.oid
    WHERE nspname = 'public' AND relkind = 'r' AND relname <> 'schema_migrations'
    ORDER BY relname
  \`);
  assert.equal(tables.length, 23);
  for (const table of tables) assert.equal(table.relrowsecurity, true, table.relname);
  assert.deepEqual((await migrator.query("SELECT policyname FROM pg_policies WHERE schemaname = 'public'")).rows, []);
  assert.deepEqual((await migrator.query(\`
    SELECT rolname, relname
    FROM pg_roles CROSS JOIN pg_class
    JOIN pg_namespace ON relnamespace = pg_namespace.oid
    WHERE rolname IN ('anon', 'authenticated', 'gram_runtime')
      AND nspname = 'public' AND relkind = 'r'
      AND has_table_privilege(rolname, pg_class.oid, 'SELECT, INSERT, UPDATE, DELETE')
  \`)).rows, []);
  console.log("PASS exact migrations 001–016 and checksums; RLS enabled on all 23 business tables");

  await assertLeastPrivilegeRuntimeIdentity(runtime);
  await migrator.query(\`
    CREATE ROLE gram_bypass LOGIN BYPASSRLS;
    CREATE ROLE gram_bridge NOLOGIN;
    CREATE ROLE gram_indirect LOGIN;
    GRANT gram_bypass TO gram_bridge WITH INHERIT FALSE, SET TRUE;
    GRANT gram_bridge TO gram_indirect WITH INHERIT FALSE, SET TRUE;
    CREATE ROLE gram_predefined LOGIN;
    GRANT pg_read_all_data TO gram_predefined;
    CREATE ROLE gram_predefined_switch LOGIN;
    GRANT pg_write_all_data TO gram_predefined_switch WITH INHERIT FALSE, SET TRUE;
    CREATE ROLE gram_db_owner LOGIN;
    CREATE ROLE gram_db_creator LOGIN;
    GRANT CREATE ON DATABASE postgres TO gram_db_creator;
    CREATE ROLE gram_schema_owner LOGIN;
    CREATE ROLE gram_object_owner LOGIN;
    CREATE ROLE gram_object_group NOLOGIN;
    GRANT gram_object_group TO gram_object_owner WITH INHERIT FALSE, SET TRUE;
    CREATE ROLE gram_schema_creator LOGIN;
    CREATE ROLE gram_schema_inherit LOGIN;
    CREATE ROLE gram_schema_switch LOGIN;
    CREATE ROLE gram_ddl NOLOGIN;
    GRANT CREATE ON SCHEMA public TO gram_schema_creator, gram_ddl;
    GRANT gram_ddl TO gram_schema_inherit WITH INHERIT TRUE, SET FALSE;
    GRANT gram_ddl TO gram_schema_switch WITH INHERIT FALSE, SET TRUE;
    ALTER DATABASE postgres OWNER TO gram_db_owner;
    ALTER SCHEMA public OWNER TO gram_schema_owner;
    CREATE TABLE public.ownership_probe (id int);
    ALTER TABLE public.ownership_probe OWNER TO gram_object_group;
  \`);
  for (const role of [
    "postgres", "gram_bypass", "gram_indirect", "gram_predefined", "gram_predefined_switch",
    "gram_db_owner", "gram_db_creator", "gram_schema_owner", "gram_object_owner",
    "gram_schema_creator", "gram_schema_inherit", "gram_schema_switch",
  ]) {
    await assert.rejects(assertLeastPrivilegeRuntimeIdentity(connect(role)), /privileged/, role);
  }
  const switched = await runtime.connect();
  try {
    await switched.query("SET ROLE gram_checkout");
    await assert.rejects(assertLeastPrivilegeRuntimeIdentity(switched), /privileged/, "switched identity");
  } finally {
    await switched.query("RESET ROLE");
    switched.release();
  }
  await migrator.query(\`
    ALTER DATABASE postgres OWNER TO postgres;
    ALTER SCHEMA public OWNER TO pg_database_owner;
    DROP TABLE public.ownership_probe;
    GRANT CREATE ON SCHEMA public TO PUBLIC;
  \`);
  await assert.rejects(assertLeastPrivilegeRuntimeIdentity(runtime), /privileged/, "PUBLIC grant");
  await migrator.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
  await assertLeastPrivilegeRuntimeIdentity(runtime);
  for (const transform of [
    () => [],
    ([{ rolsuper }]) => [{ rolsuper }],
    ([row]) => [{ ...row, rolbypassrls: null }],
  ]) {
    await assert.rejects(assertLeastPrivilegeRuntimeIdentity({
      query: async (sql) => ({ rows: transform((await runtime.query(sql)).rows) }),
    }), /privileged/);
  }
  console.log("PASS actual guard for safe login, privileged roles, ownership, effective CREATE and incomplete results");

  const checkout = {
    key: randomUUID(), token: randomUUID() + randomUUID(),
    items: [{ id: "fixture-product", weight: 500, quantity: 1 }],
    customer: {
      name: "Disposable fixture", phone: "01700000000",
      division: "Dhaka", district: "Dhaka", address: "Disposable test address",
    },
    method: "home", accepted: true,
  };
  globalThis.gramDB = Promise.resolve(runtime);
  await migrator.query("GRANT USAGE ON SCHEMA public TO gram_checkout");
  await assert.rejects(createOrder(checkout), { code: "42501" });

  // Fixture-only grants and policies for one actual guest-checkout path.
  // Each policy is scoped to the command and synthetic data it needs.
  await migrator.query(\`
    INSERT INTO products(id,sku,en,bn,description_en,description_bn,price,stock)
      VALUES ('fixture-product','fixture-sku','Fixture','Fixture','Fixture','Fixture',50000,6000),
             ('hidden-product','hidden-sku','Hidden','Hidden','Hidden','Hidden',50000,6000);
    INSERT INTO settings VALUES
      ('shipping','{"home":{"enabled":true,"base":10000,"extra":2000},"hub":{"enabled":true,"base":5000,"extra":1000},"hubs":["Test"]}'),
      ('content','{}');
    GRANT SELECT ON public.products, public.settings, public.orders TO gram_checkout;
    GRANT UPDATE (reserved) ON public.products TO gram_checkout;
    GRANT UPDATE (value) ON public.settings TO gram_checkout;
    GRANT INSERT ON public.orders, public.inventory, public.audit, public.notification_outbox TO gram_checkout;
    GRANT SELECT (event_key, channel) ON public.notification_outbox TO gram_checkout;
    CREATE POLICY fixture_product_read ON public.products FOR SELECT TO gram_checkout
      USING (id = 'fixture-product');
    CREATE POLICY fixture_product_reserve ON public.products FOR UPDATE TO gram_checkout
      USING (id = 'fixture-product') WITH CHECK (id = 'fixture-product');
    CREATE POLICY fixture_shipping_read ON public.settings FOR SELECT TO gram_checkout
      USING (key = 'shipping');
    -- FOR SHARE requires UPDATE eligibility, but checkout must never change settings.
    CREATE POLICY fixture_shipping_lock ON public.settings FOR UPDATE TO gram_checkout
      USING (key = 'shipping') WITH CHECK (false);
    CREATE POLICY fixture_guest_order_read ON public.orders FOR SELECT TO gram_checkout
      USING (user_id IS NULL);
    CREATE POLICY fixture_guest_order_insert ON public.orders FOR INSERT TO gram_checkout
      WITH CHECK (user_id IS NULL);
    CREATE POLICY fixture_inventory_insert ON public.inventory FOR INSERT TO gram_checkout
      WITH CHECK (product_id = 'fixture-product' AND kind = 'reservation');
    CREATE POLICY fixture_audit_insert ON public.audit FOR INSERT TO gram_checkout
      WITH CHECK (action = 'order.created');
    CREATE POLICY fixture_outbox_insert ON public.notification_outbox FOR INSERT TO gram_checkout
      WITH CHECK (kind = 'received');
    CREATE POLICY fixture_outbox_read ON public.notification_outbox FOR SELECT TO gram_checkout
      USING (kind = 'received');
  \`);
  const order = await createOrder(checkout);
  assert.deepEqual(await createOrder(checkout), order);
  assert.equal((await migrator.query(
    "SELECT reserved FROM public.products WHERE id = 'fixture-product'",
  )).rows[0].reserved, 500);
  assert.deepEqual((await runtime.query("SELECT id FROM public.products")).rows,
    [{ id: "fixture-product" }]);
  assert.equal((await runtime.query(
    "UPDATE public.products SET reserved = 1 WHERE id = 'hidden-product'",
  )).rowCount, 0, "RLS must prevent a write to the hidden row");
  await denied(runtime, "INSERT INTO public.inventory(id,product_id,delta,kind) VALUES ('blocked','hidden-product',1,'reservation')");
  await denied(runtime, "UPDATE public.settings SET value = '{}' WHERE key = 'shipping'");
  for (const role of ["anon", "authenticated"]) {
    await denied(connect(role), "SELECT id FROM public.products");
    await denied(connect(role), "SELECT id FROM public.orders");
  }
  for (const sql of [
    "CREATE SCHEMA runtime_denied",
    "CREATE TABLE public.runtime_denied(id int)",
    "CREATE TEMP TABLE runtime_denied(id int)",
    "ALTER TABLE public.products ADD COLUMN runtime_denied int",
    "ALTER TABLE public.products DISABLE ROW LEVEL SECURITY",
    "TRUNCATE public.orders",
    "CREATE ROLE runtime_denied",
    "SET ROLE postgres",
    "GRANT gram_checkout TO anon",
    "ALTER ROLE gram_runtime BYPASSRLS",
    "SELECT filename, checksum FROM public.schema_migrations",
    "INSERT INTO public.schema_migrations (filename, checksum) VALUES ('blocked', 'blocked')",
    "UPDATE public.schema_migrations SET checksum = 'blocked'",
    "DELETE FROM public.schema_migrations",
  ]) await denied(runtime, sql);
  console.log("PASS guest checkout and replay with narrow fixture grants; DDL, escalation, ledger and prohibited RLS operations denied");

  // Record both full-runtime incompatibilities and detect when either changes.
  // They require a reviewed application/role design before full acceptance.
  await assert.rejects(migrationStatus(runtime, files), { code: "42501" });
  assert.equal(await serviceReady(runtime), false);
  assert.deepEqual((await runtime.query(\`
    SELECT row_security_active('public.courier_bookings') AS bookings,
           row_security_active('public.courier_booking_commands') AS commands
  \`)).rows, [{ bookings: true, commands: true }]);
  await assert.rejects(assertCourierVisibility(runtime), CourierVisibilityError);
  console.log("BLOCKED full role acceptance: readiness needs ledger SELECT and courier safety rejects active RLS");
} finally {
  delete globalThis.gramDB;
  await Promise.all(pools.map((pool) => pool.end()));
}
`, timeout: 90000, stdio: ["pipe", "inherit", "inherit"] });
} finally {
  if (created) docker(["rm", "--force", name], { stdio: "ignore" });
}
