import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { GET, POST } from "../app/api/[...path]/route";
import { passwordHashAsync } from "../lib/auth";
import { initialize, query, transaction } from "../lib/db";
import {
  assertCourierVisibility,
  CourierVisibilityError,
} from "../lib/courier-safety";
import { assertLeastPrivilegeRuntimeIdentity } from "../lib/db-connection";
import { migrationStatus, readMigrationFiles } from "../lib/migration-plan";
import { seedDemo } from "../lib/seed";
import { totpCode } from "../lib/mfa";
import { withinRuntimeScope } from "../lib/runtime-scope";
import sharp from "sharp";
import { ConfirmedNotSent, processOutboxBatch } from "../lib/outbox";

if (
  process.env.GRAM_W02_DISPOSABLE !== "owned-network-none" ||
  process.env.DATABASE_URL ||
  !existsSync("/runtime/compatibility.sql") ||
  Object.values(networkInterfaces())
    .flat()
    .some((entry) => entry && !entry.internal)
) {
  throw new Error("Owned disposable PostgreSQL container required");
}

const pools: Pool[] = [];
function connect(user: string, max = 1) {
  const pool = new Pool({
    host: "/var/run/postgresql",
    port: 5432,
    database: "postgres",
    user,
    ssl: false,
    max,
    connectionTimeoutMillis: 5000,
  });
  pools.push(pool);
  return pool;
}
const bootstrap = connect("gram_fixture_admin");
const operatorRole = "postgres";
const operator = connect(operatorRole);
const runtime = connect("gram_business", 4);
const deny = async (pool: Pool, sql: string) =>
  assert.rejects(pool.query(sql), { code: "42501" });
async function api(
  route: string,
  status: number,
  body?: unknown,
  cookie?: string,
) {
  const request = new Request("http://localhost/api/" + route, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      origin: "http://localhost",
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const path = route.split("?")[0].split("/");
  const response = await (body === undefined ? GET : POST)(request, {
    params: Promise.resolve({ path }),
  });
  const data = response.headers
    .get("content-type")
    ?.includes("application/json")
    ? await response.json()
    : await response.arrayBuffer();
  assert.equal(
    response.status,
    status,
    route + (data?.error ? " " + String(data.error) : ""),
  );
  const cookies = response.headers.get("set-cookie");
  return {
    data,
    cookie: cookies?.match(/gram_session=[a-f0-9]+/)?.[0],
    challenge: cookies?.match(/gram_mfa_challenge=[a-f0-9]+/)?.[0],
  };
}

try {
  await bootstrap.query(`
    CREATE ROLE anon LOGIN;
    CREATE ROLE authenticated LOGIN;
    CREATE ROLE gram_public_only LOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE ROLE gram_business LOGIN;
    CREATE ROLE postgres LOGIN CREATEROLE CREATEDB BYPASSRLS;
    ALTER DATABASE postgres OWNER TO postgres;
    GRANT gram_business TO postgres WITH ADMIN TRUE, INHERIT FALSE, SET FALSE;
  `);
  await operator.query(
    "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role",
  );
  await initialize(operator);
  const manifest = await readMigrationFiles();
  assert.deepEqual(await migrationStatus(operator, manifest), {
    applied: 16,
    pending: [],
    legacyDatabase: false,
  });
  const install = (role: string) =>
    execFileSync(
      "psql",
      [
        "-X",
        "-U",
        operatorRole,
        "-d",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
        "-v",
        "operator_role=" + role,
        "-v",
        "runtime_role=gram_business",
        "-v",
        "install_business_access=1",
        "-f",
        "/runtime/compatibility.sql",
      ],
      { stdio: "pipe" },
    );
  assert.throws(() => install("gram_business"), /explicit operator role/);
  for (const [grant, restore] of [
    [
      "GRANT pg_read_all_data TO gram_business WITH INHERIT TRUE, SET FALSE",
      "REVOKE pg_read_all_data FROM gram_business",
    ],
    [
      "GRANT pg_write_all_data TO gram_business WITH INHERIT FALSE, SET TRUE",
      "REVOKE pg_write_all_data FROM gram_business",
    ],
    [
      "GRANT gram_business TO gram_public_only",
      "REVOKE gram_business FROM gram_public_only",
    ],
    [
      "GRANT TEMP ON DATABASE postgres TO gram_business",
      "REVOKE TEMP ON DATABASE postgres FROM gram_business",
    ],
    [
      "GRANT CREATE ON DATABASE postgres TO gram_business",
      "REVOKE CREATE ON DATABASE postgres FROM gram_business",
    ],
  ]) {
    await bootstrap.query(grant);
    try {
      assert.throws(
        () => install(operatorRole),
        /Unexpected privileges on runtime login/,
      );
    } finally {
      await bootstrap.query(restore);
    }
  }
  install(operatorRole);
  const {
    rows: [platformDefaults],
  } = await operator.query(`
    SELECT has_database_privilege('gram_public_only',current_database(),'TEMP') AS public_temp,
      has_table_privilege('service_role','public.orders','SELECT') AS service_orders,
      has_table_privilege('service_role','public.runtime_migration_evidence','SELECT') AS service_evidence
  `);
  assert.deepEqual(platformDefaults, {
    public_temp: true,
    service_orders: true,
    service_evidence: false,
  });
  assert.deepEqual(
    (
      await operator.query(`
    SELECT rolname FROM pg_roles
    WHERE rolname IN ('gram_business','gram_courier_collision_reader',
      'gram_checkout_collision_reader','gram_tracking_reader','gram_password_reader')
      AND (pg_has_role(oid,'SET') OR pg_has_role(oid,'USAGE'))
  `)
    ).rows,
    [],
  );
  assert.equal(
    (
      await operator.query(
        "SELECT count(*)::int AS count FROM pg_policies WHERE schemaname='public'",
      )
    ).rows[0].count,
    68,
  );
  console.log(
    "PASS Dashboard-style ADMIN membership and default PUBLIC TEMP with a non-superuser operator",
  );
  await seedDemo(operator);
  const password = "Synthetic W02 Test Password";
  await operator.query(
    "INSERT INTO users(id,email,name,password,role) VALUES('w02-owner','owner@example.test','Fixture Owner',$1,'owner')",
    [await passwordHashAsync(password)],
  );
  await assertLeastPrivilegeRuntimeIdentity(runtime);
  (globalThis as any).gramDB = Promise.resolve(runtime);
  assert.equal((await api("ready", 200)).data.ready, true);
  await operator.query(
    "GRANT gram_courier_collision_reader TO CURRENT_USER WITH SET TRUE, INHERIT FALSE GRANTED BY CURRENT_USER",
  );
  try {
    await assert.rejects(
      assertCourierVisibility(runtime),
      CourierVisibilityError,
    );
  } finally {
    await operator.query(
      "REVOKE gram_courier_collision_reader FROM CURRENT_USER GRANTED BY CURRENT_USER",
    );
  }
  assert.equal(await assertCourierVisibility(runtime), true);
  const publicRoles = ["anon", "authenticated", "gram_public_only"].map(
    (role) => connect(role),
  );
  const tables = (
    await operator.query(
      "SELECT relname,relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND relname<>'schema_migrations'",
    )
  ).rows;
  assert.equal(tables.length, 23);
  for (const { relname: table, relrowsecurity: enabled } of tables) {
    assert.match(table, /^[a-z_]+$/);
    assert.equal(enabled, true);
    for (const pool of publicRoles) {
      await deny(pool, "SELECT * FROM public." + table);
      await deny(pool, "DELETE FROM public." + table + " WHERE false");
    }
  }
  for (const sql of [
    "SELECT * FROM public.schema_migrations",
    "SELECT password FROM public.users",
    "CREATE TABLE public.w02_forbidden(id int)",
    "TRUNCATE public.audit",
    "DROP TABLE public.orders",
    "UPDATE public.audit SET action='forbidden'",
    "DELETE FROM public.audit",
    "SET ROLE postgres",
    "SET ROLE gram_courier_collision_reader",
    "ALTER TABLE public.orders DISABLE ROW LEVEL SECURITY",
  ])
    await deny(runtime, sql);
  await assert.rejects(
    transaction(async (db) => {
      await db.query("SET LOCAL row_security=off");
      await db.query("SELECT id FROM public.orders");
    }, runtime),
    { code: "42501" },
  );
  const shadowProbe = connect("gram_business");
  await shadowProbe.query("CREATE TEMP TABLE users (id text)");
  await shadowProbe.query("INSERT INTO pg_temp.users VALUES ('shadow')");
  await shadowProbe.query("CREATE TEMP TABLE pg_class (oid oid)");
  await shadowProbe.query("CREATE TEMP TABLE pg_roles (oid oid)");
  await assertLeastPrivilegeRuntimeIdentity(shadowProbe);
  await transaction(async (db) => {
    assert.deepEqual((await db.query("SELECT id FROM users")).rows, []);
    assert.deepEqual((await db.query("SELECT id FROM pg_temp.users")).rows, [
      { id: "shadow" },
    ]);
    const {
      rows: [evidence],
    } = await db.query(`
      SELECT gram_runtime_private.runtime_access_fingerprint(current_user) = digest AS intact
      FROM gram_runtime_private.runtime_access_evidence
    `);
    assert.equal(evidence.intact, true);
  }, shadowProbe);
  console.log(
    "PASS temporary names cannot shadow application relations or fingerprint catalogs",
  );
  const unscoped = await runtime.query("SELECT id FROM users");
  assert.deepEqual(unscoped.rows, []);
  const catalog = (await api("catalog", 200)).data;
  assert(catalog.products.some((p: any) => p.id === "patali"));
  assert(!catalog.products.some((p: any) => p.id === "mustard-oil"));

  const account = await api("auth/register", 200, {
    email: "w02@example.test",
    name: "W02 fixture",
    password,
  });
  assert(account.cookie);
  const details = await api("auth/me", 200, undefined, account.cookie);
  assert.equal(details.data.user.id, account.data.user.id);
  await api(
    "account/cart",
    200,
    {
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      expectedRevision: 0,
      accountId: account.data.user.id,
    },
    account.cookie,
  );
  await api("account/preferences", 200, { language: "en" }, account.cookie);
  const checkout = {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [
      { id: "patali", weight: 500, quantity: 1 },
      { id: "liquid", weight: 500, quantity: 1 },
    ],
    customer: {
      name: "Synthetic Customer",
      phone: "01700000000",
      division: "Dhaka",
      district: "Dhaka",
      address: "Synthetic fixture address",
    },
    method: "home",
    accepted: true,
    analyticsSession: randomUUID(),
  };
  const [first, replay] = await Promise.all([
    api("orders", 201, checkout, account.cookie),
    api("orders", 201, checkout, account.cookie),
  ]);
  assert.deepEqual(first.data, replay.data);
  const id = first.data.id;
  const bag = await api(
    "account/cart?versioned=1",
    200,
    undefined,
    account.cookie,
  );
  assert.deepEqual(bag.data.items, []);
  await api("track", 200, { id, token: checkout.token });
  await api("track", 404, { id, token: "invalid" });
  await api("account", 200, undefined, account.cookie);
  const guest = await api("orders", 201, {
    ...checkout,
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
  });
  assert.notEqual(guest.data.id, id);
  const foreignReplay = await api("orders", 400, checkout);
  assert.equal(foreignReplay.data.error, "Submission key already used");
  await api("account/privacy/export", 200, undefined, account.cookie);
  await api(
    "account/privacy/request",
    201,
    { kind: "correct_data" },
    account.cookie,
  );
  await api("account/privacy/requests", 200, undefined, account.cookie);
  await api("events", 200, {
    session: randomUUID(),
    kind: "pageview",
    path: "/en/products/patali",
    source: "direct",
  });
  process.env.R6_FORCE_STAFF_MFA = "true";
  process.env.MFA_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const enrollmentCode = randomUUID();
  process.env.MFA_ENROLLMENT_CODE = enrollmentCode;
  const login = () =>
    api("auth/login", 200, { email: "owner@example.test", password });
  const pending = await login();
  assert(pending.challenge);
  assert.equal(pending.data.mfaRequired, true);
  await api("admin/orders", 403, undefined, pending.challenge);
  const setup = await api(
    "auth/mfa/setup",
    200,
    { enrollmentCode },
    pending.challenge,
  );
  const activation = await api(
    "auth/mfa/activate",
    200,
    { code: totpCode(setup.data.secret) },
    pending.challenge,
  );
  const recovery = activation.data.recoveryCodes[0];
  assert.match(recovery, /^[A-Z2-7-]+$/);
  await api("auth/logout", 200, {}, activation.cookie);
  const resumed = await login();
  const owner = await api(
    "auth/mfa/verify",
    200,
    { code: recovery },
    resumed.challenge,
  );
  assert(owner.cookie);
  const replayedChallenge = await login();
  await api(
    "auth/mfa/verify",
    401,
    { code: recovery },
    replayedChallenge.challenge,
  );
  const retirement = await api(
    "admin/security/mfa-retirement",
    200,
    undefined,
    owner.cookie,
  );
  assert.equal(retirement.data.coverage, "unverified");
  console.log(
    "PASS limited-login MFA enrollment, sign-in, single-use recovery and safe retirement refusal",
  );
  await api(
    "admin/order",
    200,
    {
      id,
      review: {
        action: "approve",
        expectedRevision: 0,
        checks: { contactVerified: true, productsReady: true },
      },
    },
    owner.cookie,
  );
  await api(
    "admin/order",
    200,
    { id, status: "packing", expectedRevision: 1 },
    owner.cookie,
  );
  await api(
    "admin/order",
    200,
    { id, status: "ready", expectedRevision: 2 },
    owner.cookie,
  );
  const bookingCommand = {
    orderId: id,
    provider: "manual",
    mode: "manual",
    expectedRevision: 3,
    idempotencyKey: randomUUID(),
  };
  const booking = await api(
    "admin/dispatch/book",
    200,
    bookingCommand,
    owner.cookie,
  );
  assert.equal(
    (await api("admin/dispatch/book", 200, bookingCommand, owner.cookie)).data
      .replayed,
    true,
  );
  await api(
    "admin/dispatch/reconcile",
    200,
    {
      action: "mark_unknown",
      orderId: id,
      expectedRevision: booking.data.reviewRevision,
      reason: "Synthetic unknown outcome evidence",
      idempotencyKey: randomUUID(),
    },
    owner.cookie,
  );
  const bookingList = await api(
    "admin/orders?booking=outcome_unknown",
    200,
    undefined,
    owner.cookie,
  );
  assert.deepEqual(
    bookingList.data.map((o: any) => o.id),
    [id],
  );
  assert(
    (
      await api("track", 200, { id, token: checkout.token })
    ).data.tracking.events.some((e: any) => e.stage === "outcome_unknown"),
  );
  await api("admin/order?id=" + id, 200, undefined, owner.cookie);
  await api("admin/reports", 200, undefined, owner.cookie);
  await api(
    "admin/order",
    200,
    {
      id: guest.data.id,
      review: {
        action: "hold",
        expectedRevision: 0,
        reason: "Synthetic stock verification required",
      },
    },
    owner.cookie,
  );
  await api(
    "admin/order",
    200,
    {
      id: guest.data.id,
      review: {
        action: "reject",
        expectedRevision: 1,
        reason: "Synthetic order independently rejected",
      },
    },
    owner.cookie,
  );
  await api(
    "admin/category",
    200,
    { id: "w02-fixture", en: "Fixture", bn: "পরীক্ষা" },
    owner.cookie,
  );
  await api(
    "admin/settings",
    200,
    {
      key: "content",
      value: catalog.content,
      expectedContent: catalog.content,
    },
    owner.cookie,
  );
  await api(
    "admin/inventory/adjust",
    200,
    {
      key: randomUUID(),
      productId: "patali",
      kind: "correction_add",
      grams: 100,
      reason: "Synthetic inventory correction",
    },
    owner.cookie,
  );
  await api("admin/inventory", 200, undefined, owner.cookie);
  const products = await api("admin/products", 200, undefined, owner.cookie);
  const product = products.data.find((p: any) => p.id === "patali");
  await api("admin/product", 200, product, owner.cookie);
  await api(
    "admin/customers",
    200,
    { phone: "01700000000", note: "Synthetic staff note" },
    owner.cookie,
  );
  const customer = await api(
    "admin/customers?phone=01700000000",
    200,
    undefined,
    owner.cookie,
  );
  assert.equal(customer.data.note, "Synthetic staff note");
  await api("admin/notifications/sweep", 200, { limit: 1 }, owner.cookie);

  const image = await sharp({
    create: { width: 24, height: 24, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const uploaded = await api(
    "admin/media",
    200,
    { data: image.toString("base64") },
    owner.cookie,
  );
  assert(
    (await api(uploaded.data.url.slice(5), 200)).data instanceof ArrayBuffer,
  );
  await api("admin/overview", 200, undefined, owner.cookie);
  await api("admin/privacy/retention-preview", 200, undefined, owner.cookie);
  await api("admin/privacy/requests", 200, undefined, owner.cookie);
  await api("admin/notifications", 200, undefined, owner.cookie);
  await api("admin/notifications/process", 200, { limit: 1 }, owner.cookie);
  await operator.query(
    "INSERT INTO notification_outbox(id,event_key,kind,order_id,channel,status,next_attempt_at) VALUES('w02-retry','w02-retry','received',$1,'sms','pending',now()-interval '1 day')",
    [id],
  );
  let sends = 0;
  const retry = await withinRuntimeScope(
    {
      operation: "admin/notifications/process",
      account: "w02-owner",
      role: "owner",
    },
    () =>
      processOutboxBatch({
        limit: 1,
        adapter: {
          async send() {
            sends++;
            throw new ConfirmedNotSent();
          },
        },
      }),
  );
  assert.equal(retry.retry, 1);
  assert.equal(sends, 1);
  assert.deepEqual(
    (
      await operator.query(
        "SELECT status,attempts FROM notification_outbox WHERE id='w02-retry'",
      )
    ).rows,
    [{ status: "retry", attempts: 1 }],
  );
  await api("auth/logout-all", 200, {}, account.cookie);
  assert.equal(
    (await api("auth/me", 200, undefined, account.cookie)).data.user,
    null,
  );
  await assert.rejects(
    withinRuntimeScope(
      {
        operation: "order-work",
        account: "w02-owner",
        role: "owner",
        order: id,
      },
      () =>
        transaction(async (db) => {
          assert.deepEqual(
            (await db.query("SELECT id FROM public.orders FOR UPDATE")).rows,
            [{ id }],
          );
          assert.deepEqual(
            (await db.query("SELECT id FROM public.users")).rows,
            [{ id: "w02-owner" }],
          );
          assert.deepEqual(
            (await db.query("SELECT user_id FROM public.staff_mfa")).rows,
            [],
          );
          assert.deepEqual(
            (
              await db.query(
                "SELECT id FROM gram_runtime_private.password_accounts",
              )
            ).rows,
            [],
          );
          throw new Error("synthetic rollback");
        }),
    ),
    /synthetic rollback/,
  );
  await transaction(async (db) => {
    assert.deepEqual((await db.query("SELECT id FROM public.orders")).rows, []);
    assert.deepEqual(
      (await db.query("SELECT user_id FROM public.staff_mfa")).rows,
      [],
    );
  });
  await assert.rejects(
    withinRuntimeScope({ operation: "catalog" }, () =>
      transaction(async (db) => {
        await db.query("SET LOCAL statement_timeout='20ms'");
        await db.query("SELECT pg_sleep(1)");
      }),
    ),
    { code: "57014" },
  );
  assert.deepEqual(
    (await runtime.query("SELECT id FROM public.orders")).rows,
    [],
  );
  assert.equal(
    (await api("catalog", 200)).data.products.length,
    catalog.products.length,
  );
  await bootstrap.query(
    "CREATE ROLE gram_w02_membership_drift NOLOGIN; GRANT gram_w02_membership_drift TO gram_business",
  );
  assert.equal((await api("ready", 503)).data.ready, false);
  await bootstrap.query(
    "REVOKE gram_w02_membership_drift FROM gram_business; DROP ROLE gram_w02_membership_drift",
  );
  const {
    rows: [{ predicate }],
  } = await operator.query(
    "SELECT pg_get_expr(polqual,polrelid) AS predicate FROM pg_policy WHERE polname='w02_orders_select'",
  );
  await operator.query(
    "ALTER POLICY w02_orders_select ON public.orders USING (false)",
  );
  assert.equal((await api("ready", 503)).data.ready, false);
  await assert.rejects(
    withinRuntimeScope({ operation: "catalog" }, () =>
      query("SELECT id FROM public.products"),
    ),
    /grant or row policy drift/,
  );
  await operator.query(
    "ALTER POLICY w02_orders_select ON public.orders USING (" + predicate + ")",
  );
  assert.equal((await api("ready", 200)).data.ready, true);
  console.log(
    "PASS limited-login catalogue, sessions, cart fence, checkout/replay, privacy, tracking, reports and notifications",
  );
} finally {
  delete (globalThis as any).gramDB;
  await Promise.all(pools.map((pool) => pool.end()));
}
