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
const business = process.argv.includes("--business");
let created = false;

try {
  docker(["run", "--detach", "--name", name, "--network", "none",
    "--tmpfs", "/var/lib/postgresql/data",
    "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
    ...(business ? ["-e", "POSTGRES_USER=gram_fixture_admin", "-e", "POSTGRES_DB=postgres"] : []),
    ...["lib", "migrations", "node_modules", "package.json", "tsconfig.json"].flatMap(
      (entry) => mount(entry, "/app/" + entry),
    ),
    ...mount(process.execPath, "/runtime/node"),
    ...mount("scripts/runtime-compatibility.sql", "/runtime/compatibility.sql"),
    ...(business ? [
      ...mount("app/api", "/app/app/api"),
      ...mount("scripts/runtime-business-access.sql", "/runtime/runtime-business-access.sql"),
      ...mount("scripts/verify-runtime-business.ts", "/app/scripts/verify-runtime-business.ts"),
    ] : []),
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
  if (business) {
    docker(["exec", "--workdir", "/app", "--env", "NODE_ENV=test",
      "--env", "GRAM_W02_DISPOSABLE=owned-network-none",
      name, "/runtime/node", "--import", "tsx", "scripts/verify-runtime-business.ts"],
      { stdio: "inherit", timeout: 120000 });
  } else docker(["exec", "-i", "--workdir", "/app", "--env", "NODE_ENV=test",
    name, "/runtime/node", "--import", "tsx", "--input-type=module", "-"],
  { input: `
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { assertLeastPrivilegeRuntimeIdentity } from "./lib/db-connection.ts";
import { database, initialize, transaction } from "./lib/db.ts";
import { migrationStatus, readMigrationFiles } from "./lib/migration-plan.ts";
import { createOrder, reviewOrder, updateOrder } from "./lib/orders.ts";
import { courierSnapshot, initiateCourierBooking, reconcileCourierBooking } from "./lib/courier-dispatch.ts";
import { serviceReady } from "./lib/readiness.ts";
import { assertCourierVisibility, CourierVisibilityError, scopeCourierOperation } from "./lib/courier-safety.ts";

const pools = [];
const connect = (user, max = 1) => {
  const pool = new Pool({
    host: "/var/run/postgresql", port: 5432, database: "postgres", user,
    ssl: false, max, connectionTimeoutMillis: 5000,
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
    CREATE ROLE gram_public_only LOGIN;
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

  // An idle backend disconnect must leave the app's warm pool reusable.
  process.env.DATABASE_URL = "postgresql://gram_runtime@127.0.0.1/postgres";
  process.env.DATABASE_POOL_MAX = "1";
  const warmPool = await database();
  pools.push(warmPool);
  const { rows: [{ pid }] } = await warmPool.query("SELECT pg_backend_pid() AS pid");
  const removed = new Promise((resolve) => warmPool.once("remove", resolve));
  assert.equal((await migrator.query("SELECT pg_terminate_backend($1) AS stopped", [pid])).rows[0].stopped, true);
  await removed;
  assert.equal(await database(), warmPool);
  const replacement = await warmPool.query("SELECT pg_backend_pid() AS pid");
  assert.notEqual(replacement.rows[0].pid, pid);
  delete process.env.DATABASE_URL;
  delete process.env.DATABASE_POOL_MAX;
  console.log("PASS warm application pool recovers after idle PostgreSQL disconnect");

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
      VALUES ('fixture-product','fixture-sku','Fixture','Fixture','Fixture','Fixture',50000,7000),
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

  // The old readiness query still fails with a least-privilege login.
  await assert.rejects(migrationStatus(runtime, files), { code: "42501" });
  assert.equal(await serviceReady(runtime), false);
  await migrator.query("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon");
  execFileSync("psql", ["-X", "-U", "postgres", "-v", "ON_ERROR_STOP=1",
    "-v", "runtime_role=gram_runtime", "-f", "/runtime/compatibility.sql"]);
  await migrator.query("ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE SELECT ON TABLES FROM anon");
  assert.deepEqual((await runtime.query(\`
    SELECT row_security_active('public.courier_bookings') AS bookings,
           row_security_active('public.courier_booking_commands') AS commands
  \`)).rows, [{ bookings: true, commands: true }]);
  // Active RLS above was sufficient for the original courier guard to reject.
  assert.equal(await assertCourierVisibility(runtime), true);
  process.env.NODE_ENV = "production";
  try {
    await assert.rejects(assertCourierVisibility(migrator), CourierVisibilityError);
    assert.equal(await assertCourierVisibility(runtime), true);
  } finally {
    process.env.NODE_ENV = "test";
  }
  await assert.rejects(scopeCourierOperation(runtime, order.id), CourierVisibilityError);
  await assertLeastPrivilegeRuntimeIdentity(runtime);

  await migrator.query(\`
    INSERT INTO public.users(id,email,name,password,role)
      VALUES ('fixture-admin','admin@example.test','Fixture admin','disabled','admin');
    GRANT SELECT (id, role, password), UPDATE (role) ON public.users TO gram_checkout;
    GRANT UPDATE (status, history, review_status, review_revision, review_history, shipment)
      ON public.orders TO gram_checkout;
    GRANT INSERT ON public.shipment_events TO gram_checkout;
    GRANT SELECT (revision) ON public.carts TO gram_checkout;
    GRANT SELECT (mfa_verified_at) ON public.sessions TO gram_checkout;
    GRANT SELECT (secret_ciphertext) ON public.staff_mfa TO gram_checkout;
    GRANT SELECT (code_hash) ON public.mfa_recovery_codes TO gram_checkout;
    GRANT SELECT (kind) ON public.privacy_requests TO gram_checkout;
    GRANT SELECT (status) ON public.notification_outbox TO gram_checkout;
    GRANT SELECT (token_hash) ON public.mfa_challenges TO gram_checkout;
    GRANT SELECT (key) ON public.rate_limits TO gram_checkout;
    GRANT SELECT (mime) ON public.media TO gram_checkout;
    GRANT SELECT (id) ON public.categories TO gram_checkout;
    GRANT SELECT (moderation) ON public.reviews TO gram_checkout;
    CREATE POLICY fixture_actor_read ON public.users FOR SELECT TO gram_checkout
      USING (id = 'fixture-admin');
    CREATE POLICY fixture_actor_lock ON public.users FOR UPDATE TO gram_checkout
      USING (id = 'fixture-admin') WITH CHECK (false);
    CREATE POLICY fixture_order_update ON public.orders FOR UPDATE TO gram_checkout
      USING (user_id IS NULL) WITH CHECK (user_id IS NULL);
    CREATE POLICY fixture_shipment_event ON public.shipment_events FOR INSERT TO gram_checkout
      WITH CHECK (order_id IN (SELECT id FROM public.orders WHERE user_id IS NULL));
    ALTER POLICY fixture_shipping_read ON public.settings
      USING (key IN ('shipping', 'content'));
    ALTER POLICY fixture_inventory_insert ON public.inventory
      WITH CHECK (product_id = 'fixture-product' AND kind IN ('reservation', 'release'));
    ALTER POLICY fixture_audit_insert ON public.audit
      WITH CHECK (action = 'order.created' OR (actor = 'fixture-admin'
        AND (action IN ('order.status', 'order.review') OR action LIKE 'courier.%')));
    ALTER POLICY fixture_outbox_insert ON public.notification_outbox
      WITH CHECK (kind IN ('received', 'confirmed', 'packing_completed', 'shipment_updated', 'cancelled'));
    ALTER POLICY fixture_outbox_read ON public.notification_outbox
      USING (kind IN ('received', 'confirmed', 'packing_completed', 'shipment_updated', 'cancelled'));
  \`);
  assert.equal(await serviceReady(runtime), true);
  await assert.rejects(migrationStatus(runtime, files), { code: "42501" });
  assert.equal((await runtime.query(
    "SELECT has_table_privilege('public.runtime_migration_evidence', 'UPDATE') AS allowed",
  )).rows[0].allowed, false);
  await assert.rejects(runtime.query(
    "UPDATE public.runtime_migration_evidence SET digest = 'forged'",
  ), { code: "55000" });
  for (const role of ["anon", "authenticated", "gram_checkout"]) {
    const untrusted = role === "gram_checkout" ? await runtime.connect() : connect(role);
    try {
      if (role === "gram_checkout") await untrusted.query("SET ROLE gram_checkout");
      await denied(untrusted, "SELECT * FROM public.runtime_migration_evidence");
      await denied(untrusted, "SELECT * FROM public.courier_bookings");
      await denied(untrusted, "SELECT * FROM public.courier_booking_commands");
    } finally {
      if (role === "gram_checkout") {
        await untrusted.query("RESET ROLE");
        untrusted.release();
      }
    }
  }
  const { filename, checksum } = files.at(-1);
  for (const [change, undo, args] of [
    ["UPDATE public.schema_migrations SET checksum = repeat('0', 64) WHERE filename = $1",
      "UPDATE public.schema_migrations SET checksum = $2 WHERE filename = $1", [filename, checksum]],
    ["DELETE FROM public.schema_migrations WHERE filename = $1",
      "INSERT INTO public.schema_migrations (filename, checksum) VALUES ($1, $2)", [filename, checksum]],
    ["INSERT INTO public.schema_migrations (filename, checksum) VALUES ('017_unknown.sql', $1)",
      "DELETE FROM public.schema_migrations WHERE filename = '017_unknown.sql'", [checksum]],
  ]) {
    await migrator.query(change, args.slice(0, 1));
    assert.equal(await serviceReady(runtime), false, change);
    await migrator.query(undo, undo.includes("$2") ? args : []);
    assert.equal(await serviceReady(runtime), true, undo);
  }
  await migrator.query("ALTER VIEW public.runtime_migration_evidence RENAME TO missing_evidence");
  assert.equal(await serviceReady(runtime), false);
  const { rows: [{ digest }] } = await runtime.query("SELECT digest FROM public.missing_evidence");
  assert.match(digest, /^[0-9a-f]{64}$/);
  await migrator.query("CREATE VIEW public.runtime_migration_evidence WITH (security_barrier=true) AS SELECT 16::int AS applied, '" + digest + "'::text AS digest");
  await migrator.query("GRANT SELECT ON public.runtime_migration_evidence TO gram_runtime");
  assert.equal(await serviceReady(runtime), false, "constant digest is not linked to the ledger");
  await migrator.query("DROP VIEW public.runtime_migration_evidence");
  await migrator.query("ALTER VIEW public.missing_evidence RENAME TO runtime_migration_evidence");
  assert.equal(await serviceReady(runtime), true);
  console.log("PASS live migration digest with operator-only ledger; missing, stale, mismatched and newer evidence fail readiness");

  const actor = "fixture-admin";
  const approve = async (id) => {
    assert.equal((await reviewOrder(id, { action: "approve", expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    }, actor)).review_status, "approved");
    await updateOrder(id, "packing", actor, 1);
    await updateOrder(id, "ready", actor, 2);
  };
  await approve(order.id);
  const otherOrder = await createOrder({ ...checkout, key: randomUUID() });
  await approve(otherOrder.id);
  const book = { orderId: order.id, provider: "steadfast", expectedRevision: 3,
    idempotencyKey: randomUUID().toUpperCase() };
  let calls = 0;
  const customAdapter = {
    async book() {
      calls++;
      return { success: true, courierReference: "fixture-reference", status: "accepted" };
    },
    async checkStatus() {
      assert.fail("Replay or a cross-order key collision must never query a provider");
    },
  };
  const options = { customAdapter };
  await assert.rejects(initiateCourierBooking(book, "untrusted", options), /Forbidden/);
  const booking = await initiateCourierBooking(book, actor, options);
  assert.equal(booking.bookingState, "confirmed");
  assert.equal((await initiateCourierBooking(book, actor, options)).replayed, true);
  const collisionLookup = "SELECT occupied FROM gram_runtime_private.courier_command_collision";
  const readReceipt = "SELECT booking_id,actor,request_hash FROM public.courier_booking_commands WHERE key=$1";
  assert.deepEqual((await runtime.query(collisionLookup)).rows, [{ occupied: null }]);
  await transaction(async (db) => {
    await scopeCourierOperation(db, order.id, book.idempotencyKey);
    const { rows: [receipt] } = await db.query(readReceipt, [book.idempotencyKey]);
    assert.equal(receipt.booking_id, booking.bookingId);
    assert.equal(receipt.actor, actor);
    assert.equal(typeof receipt.request_hash, "string");
  });
  await assert.rejects(transaction(async (db) => {
    await scopeCourierOperation(db, otherOrder.id, book.idempotencyKey);
    assert.deepEqual((await db.query(readReceipt, [book.idempotencyKey])).rows, []);
    assert.deepEqual((await db.query("SELECT id FROM public.courier_bookings FOR SHARE")).rows, []);
    assert.deepEqual((await db.query(collisionLookup)).rows, [{ occupied: true }]);
    throw new Error("synthetic scope rollback");
  }), /synthetic scope rollback/);
  assert.deepEqual((await runtime.query(collisionLookup)).rows, [{ occupied: null }]);
  await transaction(async (db) => {
    await scopeCourierOperation(db, otherOrder.id, randomUUID());
    assert.deepEqual((await db.query(collisionLookup)).rows, [{ occupied: false }]);
  });
  await denied(runtime, "SELECT order_id,created_at FROM public.courier_booking_commands");
  await denied(runtime, "SET ROLE gram_courier_collision_reader");
  for (const role of ["anon", "authenticated", "gram_public_only"])
    await denied(connect(role), collisionLookup);
  await assert.rejects(transaction(async (db) => {
    await db.query("SET LOCAL ROLE gram_courier_collision_reader");
    await db.query("SELECT actor FROM public.courier_booking_commands");
  }, migrator), { code: "42501" });
  const viewName = "gram_runtime_private.courier_command_collision";
  const { rows: [{ definition }] } = await migrator.query(
    "SELECT pg_get_viewdef($1::regclass) AS definition", [viewName],
  );
  await migrator.query("CREATE OR REPLACE VIEW " + viewName + " AS SELECT false AS occupied");
  assert.equal(await serviceReady(runtime), false);
  await assert.rejects(initiateCourierBooking(book, actor, options), CourierVisibilityError);
  await migrator.query("CREATE OR REPLACE VIEW " + viewName + " WITH (security_barrier = true) AS " + definition);
  await migrator.query("ALTER VIEW gram_runtime_private.courier_command_collision SET (security_invoker = true)");
  assert.equal(await serviceReady(runtime), false);
  await assert.rejects(initiateCourierBooking(book, actor, options), CourierVisibilityError);
  await migrator.query("ALTER VIEW gram_runtime_private.courier_command_collision RESET (security_invoker)");
  await migrator.query("GRANT SELECT (actor) ON public.courier_booking_commands TO gram_courier_collision_reader");
  assert.equal(await serviceReady(runtime), false);
  await assert.rejects(initiateCourierBooking(book, actor, options), CourierVisibilityError);
  await migrator.query("REVOKE SELECT (actor) ON public.courier_booking_commands FROM gram_courier_collision_reader");
  await migrator.query("ALTER POLICY runtime_courier_command_collision ON public.courier_booking_commands USING (false)");
  assert.equal(await serviceReady(runtime), false);
  await assert.rejects(initiateCourierBooking(book, actor, options), CourierVisibilityError);
  await migrator.query("ALTER POLICY runtime_courier_command_collision ON public.courier_booking_commands USING (key::text = current_setting('gram_bazaar.courier_command', true))");
  assert.equal(await serviceReady(runtime), true);
  assert.equal(calls, 1);
  console.log("PASS same-order receipt, cross-order collision-only projection, scoped rollback, permissions and view/policy drift");

  await assert.rejects(initiateCourierBooking({ ...book, expectedRevision: booking.reviewRevision,
    idempotencyKey: randomUUID() }, actor, options), /active courier booking/);
  await assert.rejects(initiateCourierBooking({ ...book, orderId: otherOrder.id }, actor, options),
    /Idempotency key belongs to another action/);
  await assert.rejects(reconcileCourierBooking({ action: "check_provider", orderId: otherOrder.id,
    expectedRevision: 3, idempotencyKey: book.idempotencyKey }, actor, options),
    /Idempotency key belongs to another action/);
  assert.equal(calls, 1);
  const snapshot = (id) => transaction(async (db) => {
    const { rows: [stored] } = await db.query("SELECT * FROM public.orders WHERE id=$1", [id]);
    return courierSnapshot(db, stored);
  });
  assert.equal((await snapshot(order.id)).bookingSafety.active, true);
  assert.equal((await snapshot(otherOrder.id)).bookingSafety.active, false);
  assert.deepEqual((await runtime.query("SELECT id FROM public.courier_bookings")).rows, []);
  assert.deepEqual((await runtime.query("SELECT key FROM public.courier_booking_commands")).rows, []);
  await transaction(async (db) => {
    await scopeCourierOperation(db, otherOrder.id, randomUUID());
    assert.deepEqual((await db.query("SELECT id FROM public.courier_bookings")).rows, []);
    assert.deepEqual((await db.query("SELECT key FROM public.courier_booking_commands")).rows, []);
    assert.equal((await db.query("UPDATE public.courier_bookings SET revision=1")).rowCount, 0);
    await assert.rejects(migrator.query("SET lock_timeout='150ms'; ALTER POLICY runtime_courier_bookings_read ON public.courier_bookings USING (false)"), { code: "55P03" });
  });
  await denied(runtime, "DELETE FROM public.courier_bookings");
  await assert.rejects(updateOrder(order.id, "cancelled", actor, booking.reviewRevision),
    /Reconcile or verify external cancellation/);

  // Restrictive policy on an inherited role could hide a real active booking
  // from SELECT FOR UPDATE. Every path must reject before acting on absence.
  await migrator.query("CREATE POLICY fixture_hide_active ON public.courier_bookings AS RESTRICTIVE FOR UPDATE TO gram_checkout USING (booking_state <> 'confirmed')");
  assert.equal(await serviceReady(runtime), false);
  await assert.rejects(updateOrder(order.id, "cancelled", actor, booking.reviewRevision), CourierVisibilityError);
  await assert.rejects(updateOrder(order.id, "shipped", actor, booking.reviewRevision), CourierVisibilityError);
  await assert.rejects(initiateCourierBooking(book, actor, options), CourierVisibilityError);
  await assert.rejects(snapshot(order.id), CourierVisibilityError);
  await migrator.query("DROP POLICY fixture_hide_active ON public.courier_bookings");
  await migrator.query("ALTER POLICY runtime_courier_commands_read ON public.courier_booking_commands USING (false)");
  await assert.rejects(initiateCourierBooking(book, actor, options), CourierVisibilityError);
  await migrator.query("ALTER POLICY runtime_courier_commands_read ON public.courier_booking_commands USING (key::text = current_setting('gram_bazaar.courier_command', true) AND order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''))");
  assert.equal(await serviceReady(runtime), true);
  assert.equal(calls, 1);

  const { rows: [{ shipment }] } = await runtime.query("SELECT shipment FROM public.orders WHERE id=$1", [order.id]);
  const cancellation = { orderId: order.id, bookingId: booking.bookingId,
    expectedShipment: shipment, reason: "Synthetic independently verified cancellation" };
  const pending = await reconcileCourierBooking({ ...cancellation, action: "cancel_prepare",
    idempotencyKey: randomUUID(), expectedRevision: booking.reviewRevision }, actor);
  assert.equal(pending.bookingState, "cancel_requested");
  await assert.rejects(updateOrder(order.id, "cancelled", actor, pending.reviewRevision),
    /Reconcile or verify external cancellation/);
  const verify = { ...cancellation, action: "cancel_verified", outcomeVerified: true,
    expectedRevision: pending.reviewRevision, idempotencyKey: randomUUID() };
  const cancelled = await reconcileCourierBooking(verify, actor);
  assert.equal(cancelled.bookingState, "cancel_confirmed");
  assert.equal((await reconcileCourierBooking(verify, actor)).replayed, true);
  assert.equal((await snapshot(order.id)).bookingSafety.dispatchBlocked, true);
  assert.equal((await updateOrder(order.id, "cancelled", actor, cancelled.reviewRevision)).ok, true);

  let statusCalls = 0;
  const uncertain = { ...book, orderId: otherOrder.id, idempotencyKey: randomUUID() };
  const uncertainOptions = { customAdapter: {
    async book() { throw new Error("Synthetic provider response was lost"); },
    async checkStatus() { statusCalls++; return { found: false }; },
  } };
  await assert.rejects(initiateCourierBooking(uncertain, actor, uncertainOptions), { code: "OUTCOME_UNKNOWN" });
  const unsettled = await snapshot(otherOrder.id);
  assert.equal(unsettled.courierBooking.booking_state, "outcome_unknown");
  assert.equal(unsettled.bookingSafety.dispatchBlocked, true);
  const revision = (await runtime.query("SELECT review_revision FROM public.orders WHERE id=$1",
    [otherOrder.id])).rows[0].review_revision;
  const checkProvider = { orderId: otherOrder.id, action: "check_provider",
    expectedRevision: revision, idempotencyKey: randomUUID() };
  assert.equal((await reconcileCourierBooking(checkProvider, actor, uncertainOptions)).bookingState, "outcome_unknown");
  assert.equal((await reconcileCourierBooking(checkProvider, actor, uncertainOptions)).replayed, true);
  assert.equal(statusCalls, 1);
  assert.equal((await snapshot(otherOrder.id)).bookingSafety.dispatchBlocked, true);
  assert.deepEqual((await runtime.query("SELECT id FROM public.courier_bookings")).rows, []);
  assert.equal((await migrator.query(
    "SELECT reserved FROM public.products WHERE id = 'fixture-product'",
  )).rows[0].reserved, 500, "only the other order remains reserved");
  assert.equal(calls, 1);
  // Hold the winning external call open while a different order attempts the
  // same key using a second real runtime connection.
  const thirdOrder = await createOrder({ ...checkout, key: randomUUID() });
  await approve(thirdOrder.id);
  await assert.rejects(initiateCourierBooking({ ...uncertain, orderId: thirdOrder.id,
    idempotencyKey: randomUUID() }, actor, uncertainOptions), { code: "OUTCOME_UNKNOWN" });
  const revisionFor = async (id) => (await runtime.query(
    "SELECT review_revision FROM public.orders WHERE id=$1", [id],
  )).rows[0].review_revision;
  const sharedKey = randomUUID();
  const winner = { ...checkProvider, expectedRevision: await revisionFor(otherOrder.id), idempotencyKey: sharedKey };
  const contender = { ...winner, orderId: thirdOrder.id, expectedRevision: await revisionFor(thirdOrder.id) };
  const concurrent = connect("gram_runtime", 3);
  globalThis.gramDB = Promise.resolve(concurrent);
  let callStarted, releaseCall;
  const started = new Promise((resolve) => { callStarted = resolve; });
  const release = new Promise((resolve) => { releaseCall = resolve; });
  let concurrentCalls = 0;
  const pollOptions = { timeoutMs: 5000, customAdapter: {
    async checkStatus() {
      concurrentCalls++;
      callStarted();
      await release;
      return { found: false };
    },
  } };
  const winningCall = reconcileCourierBooking(winner, actor, pollOptions);
  try {
    await Promise.race([started, winningCall.then(() => assert.fail("Expected a provider call"))]);
    await assert.rejects(reconcileCourierBooking(contender, actor, pollOptions),
      /Idempotency key belongs to another action/);
    assert.equal(concurrentCalls, 1);
  } finally {
    releaseCall();
    await winningCall;
    globalThis.gramDB = Promise.resolve(runtime);
  }
  assert.equal((await reconcileCourierBooking(winner, actor, pollOptions)).replayed, true);
  assert.equal(concurrentCalls, 1);
  console.log("PASS different-order concurrent polling uses one provider call and one globally unique receipt");
  console.log("PASS review, courier booking, replay, cancellation, unknown-outcome reconciliation, reservation release and fail-closed policy drift with RLS active");
} finally {
  delete globalThis.gramDB;
  await Promise.all(pools.map((pool) => pool.end()));
}
`, timeout: 90000, stdio: ["pipe", "inherit", "inherit"] });
} finally {
  if (created) docker(["rm", "--force", name], { stdio: "ignore" });
}
