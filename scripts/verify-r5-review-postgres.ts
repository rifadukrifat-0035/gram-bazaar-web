import {
  initiateCourierBooking,
  reconcileCourierBooking,
  getLatestBooking,
} from "../lib/courier-dispatch";
import { MockCourierAdapter } from "../lib/courier-adapter";
import {
  assertCourierVisibility,
  assertCourierDispatchClear,
} from "../lib/courier-safety";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { initialize, query, database, close, transaction } from "../lib/db";
import { createOrder, updateOrder, reviewOrder } from "../lib/orders";
import { writeCart } from "../lib/cart";
import {
  processOutboxBatch,
  ConfirmedNotSent,
  enqueueBusinessEvent,
} from "../lib/outbox";
import { hash } from "../lib/auth";
import { POST } from "../app/api/[...path]/route";
if (
  process.env.R5_REVIEW_DISPOSABLE !== "owned-network-none" ||
  process.env.DATABASE_URL !==
    "postgresql://postgres@localhost/postgres?host=/var/run/postgresql"
)
  throw new Error("Owned disposable container guard required");
const mode = process.env.R5_REVIEW_MODE;
await initialize();
console.log(
  "PostgreSQL actual application:",
  (await query("SHOW server_version")).rows[0],
);
await query(
  "INSERT INTO users(id,email,name,password,role) VALUES('test-admin','fixture-staff@example.test','Fixture staff','unused','admin')",
);
await query("INSERT INTO categories VALUES('test','Test','নমুনা')");
for (const id of ["a", "b", "scarce"])
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES($1,$1,$1,'নমুনা','Test','নমুনা','test',50000,30000,$2)",
    [id, id === "scarce" ? 1500 : 100000],
  );
await query(
  "INSERT INTO users(id,email,name,password) VALUES('customer','customer@example.test','Customer','unused')",
);
await query("INSERT INTO settings VALUES('shipping',$1)", [
  JSON.stringify({
    home: { enabled: true, base: 10000, extra: 2000 },
    hub: { enabled: true, base: 5000, extra: 1000 },
    hubs: ["Test"],
  }),
]);
function input(id = "a", weight = 500) {
  return {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [{ id, weight, quantity: 1 }],
    customer: {
      name: "Disposable PostgreSQL",
      phone: "01700000000",
      email: "local@example.test",
      division: "Dhaka",
      district: "Dhaka",
      address: "Disposable concurrency fixture",
    },
    method: "home",
    accepted: true,
  };
}
const pool = await database();
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function independent() {
  const holder = await pool.connect();
  await holder.query("BEGIN");
  await holder.query("SELECT id FROM products WHERE id='a' FOR UPDATE");
  const started = performance.now();
  let aDone = false,
    bDone = false;
  const a = createOrder(input("a")).then((r) => {
    aDone = true;
    return r;
  });
  // Observe A waiting on the deliberately held row/global lock before starting B.
  for (let i = 0; i < 100; i++) {
    if (
      (
        await query(
          "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND pid<>pg_backend_pid()",
        )
      ).rows[0].n
    )
      break;
    await delay(10);
  }
  const bStarted = performance.now();
  const b = createOrder(input("b")).then((r) => {
    bDone = true;
    return r;
  });
  await Promise.race([b, delay(mode === "baseline" ? 500 : 3000)]);
  const completedBeforeRelease = bDone;
  const bMs = performance.now() - bStarted;
  assert.equal(aDone, false);
  if (mode === "baseline") assert.equal(completedBeforeRelease, false);
  else assert.equal(completedBeforeRelease, true);
  await holder.query("COMMIT");
  holder.release();
  await Promise.all([a, b]);
  console.log(
    JSON.stringify({
      scenario: "held product a; unrelated product b",
      mode,
      bCompletedBeforeRelease: completedBeforeRelease,
      bObservedMs: +bMs.toFixed(2),
      totalMs: +(performance.now() - started).toFixed(2),
    }),
  );
}
try {
  await independent();
  if (mode === "baseline") {
    console.log(
      "CONFIRMED: global checkout advisory lock serializes unrelated products",
    );
  } else {
    for (const actor of ["admin-a", "admin-b"]) {
      await query(
        "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$1,'unused','admin')",
        [actor, actor + "@example.test"],
      );
      await query(
        "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
        [hash(actor), actor],
      );
    }
    async function request(route: string, body: unknown, actor: string) {
      return POST(
        new Request("http://localhost/api/" + route, {
          method: "POST",
          headers: {
            Origin: "http://localhost",
            "Content-Type": "application/json",
            Cookie: "gram_session=" + actor,
          },
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ path: route.split("/") }) },
      );
    }
    const shipping = (
      await query("SELECT value FROM settings WHERE key='shipping'")
    ).rows[0].value;
    const edits = await Promise.all(
      ["admin-a", "admin-b"].map((actor, i) =>
        request(
          "admin/settings",
          {
            key: "shipping",
            value: {
              ...shipping,
              home: { ...shipping.home, base: 11000 + i * 1000 },
            },
            expectedShipping: shipping,
          },
          actor,
        ),
      ),
    );
    assert.deepEqual(edits.map((r) => r.status).sort(), [200, 409]);
    const shipmentOrder = await createOrder(input());
    await reviewOrder(
      shipmentOrder.id,
      {
        action: "approve",
        expectedRevision: 0,
        checks: { contactVerified: true, productsReady: true },
      },
      "test-admin",
    );
    for (const status of ["packing", "ready"])
      await updateOrder(shipmentOrder.id, status, "test-admin");
    const shipmentEdits = await Promise.all(
      ["admin-a", "admin-b"].map((actor) =>
        request(
          "admin/order",
          {
            id: shipmentOrder.id,
            expectedShipment: {},
            shipment: {
              courier: actor,
              reference: actor,
              cost: 4100,
              costRecorded: true,
            },
          },
          actor,
        ),
      ),
    );
    assert.deepEqual(shipmentEdits.map((r) => r.status).sort(), [200, 409]);
    assert.equal(
      (
        await query(
          "SELECT count(*)::int AS n FROM shipment_events WHERE order_id=$1",
          [shipmentOrder.id],
        )
      ).rows[0].n,
      1,
    );
    console.log(
      "PASS actual pg.Pool API: concurrent shipping/shipment snapshots give exactly one 200 and one 409 across independent authorized sessions",
    );
    const eventKey = "pg-duplicate-" + randomUUID();
    await Promise.all(
      [1, 2, 3].map(() =>
        transaction((db) =>
          enqueueBusinessEvent(db, {
            key: eventKey,
            kind: "received",
            orderId: shipmentOrder.id,
            customerNotification: true,
          }),
        ),
      ),
    );
    assert.equal(
      (
        await query(
          "SELECT count(*)::int AS n FROM notification_outbox WHERE event_key=$1",
          [eventKey],
        )
      ).rows[0].n,
      3,
    );
    console.log(
      "PASS actual pg.Pool: concurrent duplicate event keys create exactly one internal/email/SMS identity",
    );
    const same = input();
    const before = (await query("SELECT reserved FROM products WHERE id='a'"))
      .rows[0].reserved;
    const retries = await Promise.all([
      createOrder(same),
      createOrder(same),
      createOrder(same),
    ]);
    assert.equal(new Set(retries.map((r) => r.id)).size, 1);
    assert.equal(
      (
        await query(
          "SELECT count(*)::int AS n FROM orders WHERE request_key=$1",
          [same.key],
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (await query("SELECT reserved FROM products WHERE id='a'")).rows[0]
        .reserved,
      before + 500,
    );
    const conflict = input();
    const conflicting = await Promise.allSettled([
      createOrder(conflict),
      createOrder({
        ...conflict,
        customer: { ...conflict.customer, name: "Different" },
      }),
    ]);
    assert.equal(conflicting.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(conflicting.filter((r) => r.status === "rejected").length, 1);
    const buyers = await Promise.allSettled([
      createOrder(input("scarce", 1000)),
      createOrder(input("scarce", 1000)),
    ]);
    assert.equal(buyers.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      (await query("SELECT reserved FROM products WHERE id='scarce'")).rows[0]
        .reserved,
      1000,
    );
    const x = input(),
      y = input();
    x.items.push({ id: "b", weight: 500, quantity: 1 });
    y.items = [
      { id: "b", weight: 500, quantity: 1 },
      { id: "a", weight: 500, quantity: 1 },
    ];
    await Promise.all([createOrder(x), createOrder(y)]);
    await writeCart("customer", [{ id: "a", weight: 500, quantity: 1 }], 0);
    const checkout = input();
    const holder = await pool.connect();
    const accountLock = "SELECT id FROM users WHERE id=$1 FOR UPDATE";
    const waitForAccountLock = async (blockerPid: number) => {
      for (let attempt = 0; attempt < 100; attempt++) {
        const waiter = await query(
          `SELECT pid FROM pg_stat_activity
           WHERE datname = current_database() AND query = $1
             AND $2 = ANY(pg_blocking_pids(pid))`,
          [accountLock, blockerPid],
        );
        if (waiter.rows.length === 1) return waiter.rows[0].pid as number;
        await delay(10);
      }
      assert.fail("Expected an account row lock waiter behind the designated transaction");
    };
    try {
      await holder.query("BEGIN");
      const { pid: holderPid } = (
        await holder.query("SELECT pg_backend_pid() AS pid")
      ).rows[0];
      await holder.query(accountLock, ["customer"]);
      const purchased = Promise.allSettled([createOrder(checkout, "customer")]);
      const checkoutPid = await waitForAccountLock(holderPid);
      const stale = Promise.allSettled([
        writeCart("customer", [{ id: "a", weight: 500, quantity: 2 }], 1),
      ]);
      // Observe the stale save queued behind checkout before releasing the row.
      await waitForAccountLock(checkoutPid);
      await holder.query("COMMIT");
      const [purchase] = await purchased;
      if (purchase.status === "rejected") throw purchase.reason;
      const [save] = await stale;
      assert.equal(save.status, "rejected");
    } finally {
      try {
        await holder.query("ROLLBACK");
      } finally {
        holder.release();
      }
    }
    const cart = (
      await query("SELECT items,revision FROM carts WHERE user_id='customer'")
    ).rows[0];
    assert.deepEqual(cart.items, []);
    assert.equal(cart.revision, 2);
    const order = retries[0];
    for (const state of ["confirmed", "packing", "ready"])
      await (state === "confirmed"
        ? reviewOrder(
            order.id,
            {
              action: "approve",
              expectedRevision: 0,
              checks: { contactVerified: true, productsReady: true },
            },
            "test-admin",
          )
        : updateOrder(order.id, state, "test-admin"));
    const stock = (await query("SELECT stock FROM products WHERE id='a'"))
      .rows[0].stock;
    const dispatch = await Promise.allSettled([
      updateOrder(order.id, "shipped", "test-admin"),
      updateOrder(order.id, "shipped", "test-admin"),
    ]);
    assert.equal(dispatch.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      (await query("SELECT stock FROM products WHERE id='a'")).rows[0].stock,
      stock - 500,
    );
    console.log(
      "PASS actual pg.Pool: same-key retries/conflicts, no oversell, reversed product order, cart fence and single dispatch consumption",
    );
    const reviewFixture = await createOrder(input("b"));
    const decision = {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    };
    const decisions = await Promise.allSettled([
      reviewOrder(reviewFixture.id, decision, "test-admin"),
      reviewOrder(
        reviewFixture.id,
        {
          action: "reject",
          expectedRevision: 0,
          reason: "Competing synthetic review decision",
        },
        "test-admin",
      ),
    ]);
    assert.equal(decisions.filter((r) => r.status === "fulfilled").length, 1);
    const reviewed = (
      await query("SELECT * FROM orders WHERE id=$1", [reviewFixture.id])
    ).rows[0];
    assert.equal(reviewed.review_revision, 1);
    assert.equal(reviewed.review_history.length, 1);
    const held = await createOrder(input("b"));
    await reviewOrder(held.id, decision, "test-admin");
    await updateOrder(held.id, "packing", "test-admin", 1);
    await updateOrder(held.id, "ready", "test-admin", 2);
    const beforeHold = (
      await query("SELECT stock,reserved FROM products WHERE id='b'")
    ).rows[0];
    const race = await Promise.allSettled([
      reviewOrder(
        held.id,
        {
          action: "hold",
          expectedRevision: 3,
          reason: "Concurrent dispatch verification hold",
        },
        "test-admin",
      ),
      updateOrder(held.id, "shipped", "test-admin", 3),
    ]);
    assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
    const heldState = (
      await query(
        "SELECT status,review_status,review_revision FROM orders WHERE id=$1",
        [held.id],
      )
    ).rows[0];
    const afterHold = (
      await query("SELECT stock,reserved FROM products WHERE id='b'")
    ).rows[0];
    assert.equal(heldState.review_revision, 4);
    assert.equal(
      afterHold.stock,
      beforeHold.stock - (heldState.status === "shipped" ? 500 : 0),
    );
    assert.equal(
      afterHold.reserved,
      beforeHold.reserved - (heldState.status === "shipped" ? 500 : 0),
    );
    const rejected = await createOrder(input("b"));
    const rejectionDecision = {
      action: "reject",
      expectedRevision: 0,
      reason: "Concurrent duplicate rejection test",
    };
    const releases = await Promise.allSettled([
      reviewOrder(rejected.id, rejectionDecision, "test-admin"),
      reviewOrder(rejected.id, rejectionDecision, "test-admin"),
    ]);
    assert.equal(releases.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      (
        await query(
          "SELECT count(*)::int AS n FROM inventory WHERE order_id=$1 AND kind='release'",
          [rejected.id],
        )
      ).rows[0].n,
      1,
    );
    console.log(
      "PASS R7B actual pg.Pool: competing approval/reject, hold/dispatch and duplicate release serialize with one revision winner",
    );

    await updateOrder(order.id, "delivered", "test-admin");
    const revocation = await pool.connect();
    await revocation.query("BEGIN");
    await revocation.query("UPDATE users SET role='orders' WHERE id='admin-a'");
    let paymentRequest: Promise<Response> | undefined;
    try {
      paymentRequest = request(
        "admin/order",
        { id: order.id, payment: "collected" },
        "admin-a",
      );
      let waiting = false;
      for (let i = 0; i < 100; i++) {
        const blocked = (
          await query(
            "SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE 'SELECT role FROM users%FOR SHARE%' AND pid<>pg_backend_pid()",
          )
        ).rows[0].n;
        if (blocked) {
          waiting = true;
          break;
        }
        await delay(10);
      }
      assert(
        waiting,
        "Order mutation must wait for concurrent staff-role revocation",
      );
      await revocation.query("COMMIT");
      assert.equal((await paymentRequest).status, 403);
      assert.equal(
        (await query("SELECT payment FROM orders WHERE id=$1", [order.id]))
          .rows[0].payment,
        "pending",
      );
      console.log(
        "PASS R7B actual pg.Pool/API: pending role downgrade fences COD authorization before order mutation",
      );
    } finally {
      await revocation.query("ROLLBACK");
      revocation.release();
      if (paymentRequest) await paymentRequest;
      await query("UPDATE users SET role='admin' WHERE id='admin-a'");
    }

    // R7C: real independent pg.Pool transactions, fixture adapters, no provider network.
    async function readyCourierOrder() {
      const o = await createOrder(input("b"));
      await reviewOrder(
        o.id,
        {
          action: "approve",
          expectedRevision: 0,
          checks: { contactVerified: true, productsReady: true },
        },
        "test-admin",
      );
      await updateOrder(o.id, "packing", "test-admin", 1);
      await updateOrder(o.id, "ready", "test-admin", 2);
      return o;
    }
    const courierOrder = await readyCourierOrder(),
      courierKey = randomUUID();
    let providerCalls = 0;
    const fixtureAdapter = new MockCourierAdapter({
      trackingCode: "PG-FIXTURE-REFERENCE",
      delayMs: 20,
    });
    const fixtureCourierAdapter = {
      book: async (r: any) => {
        providerCalls++;
        return fixtureAdapter.book(r);
      },
      checkStatus: async () => ({ found: false }),
    };
    const courierBody = {
      orderId: courierOrder.id,
      provider: "steadfast" as const,
      expectedRevision: 3,
      idempotencyKey: courierKey,
    };
    const concurrent = await Promise.all([
      initiateCourierBooking(courierBody, "test-admin", {
        customAdapter: fixtureCourierAdapter,
      }),
      initiateCourierBooking(courierBody, "test-admin", {
        customAdapter: fixtureCourierAdapter,
      }),
    ]);
    assert.equal(concurrent[0].bookingId, concurrent[1].bookingId);
    assert.equal(providerCalls, 1);
    await assert.rejects(() =>
      initiateCourierBooking(
        { ...courierBody, provider: "pathao" },
        "test-admin",
        { customAdapter: fixtureCourierAdapter },
      ),
    );
    const recorded = await getLatestBooking({ query }, courierOrder.id);
    assert.equal(recorded.booking_state, "confirmed");
    const currentShipment = (
      await query("SELECT shipment FROM orders WHERE id=$1", [courierOrder.id])
    ).rows[0].shipment;
    const paused = await reconcileCourierBooking(
      {
        orderId: courierOrder.id,
        expectedRevision: 4,
        idempotencyKey: randomUUID(),
        action: "cancel_prepare",
        bookingId: recorded.id,
        expectedShipment: currentShipment,
        reason: "Native fixture pause before external cancellation",
      },
      "test-admin",
    );
    const cancelled = await reconcileCourierBooking(
      {
        orderId: courierOrder.id,
        expectedRevision: paused.reviewRevision,
        idempotencyKey: randomUUID(),
        action: "cancel_verified",
        bookingId: recorded.id,
        expectedShipment: currentShipment,
        outcomeVerified: true,
        reason: "Native fixture supervisor verified external cancellation",
      },
      "test-admin",
    );
    await assert.rejects(
      () =>
        updateOrder(
          courierOrder.id,
          "shipped",
          "test-admin",
          cancelled.reviewRevision,
        ),
      /reference was cancelled/,
    );
    console.log(
      "PASS R7C actual pg.Pool: identical-key concurrency invokes one fixture call; conflicting replay and cancelled-reference dispatch blocked",
    );

    const racingOrder = await readyCourierOrder();
    const racingBooking = await initiateCourierBooking(
      {
        orderId: racingOrder.id,
        provider: "steadfast",
        expectedRevision: 3,
        idempotencyKey: randomUUID(),
      },
      "test-admin",
      {
        customAdapter: new MockCourierAdapter({
          trackingCode: "PG-CANCEL-RACE",
        }),
      },
    );
    const racingShipment = (
      await query("SELECT shipment FROM orders WHERE id=$1", [racingOrder.id])
    ).rows[0].shipment;
    const racingStock = (
      await query("SELECT stock,reserved FROM products WHERE id='b'")
    ).rows[0];
    const cancelRace = await Promise.allSettled([
      reconcileCourierBooking(
        {
          orderId: racingOrder.id,
          expectedRevision: racingBooking.reviewRevision,
          idempotencyKey: randomUUID(),
          action: "cancel_prepare",
          bookingId: racingBooking.bookingId,
          expectedShipment: racingShipment,
          reason: "Pause before external cancellation in native race",
        },
        "test-admin",
      ),
      updateOrder(
        racingOrder.id,
        "shipped",
        "test-admin",
        racingBooking.reviewRevision,
      ),
    ]);
    assert.equal(cancelRace.filter((r) => r.status === "fulfilled").length, 1);
    const won = (
      await query("SELECT status FROM orders WHERE id=$1", [racingOrder.id])
    ).rows[0].status;
    const afterRace = (
      await query("SELECT stock,reserved FROM products WHERE id='b'")
    ).rows[0];
    const grams = (
      await query("SELECT items FROM orders WHERE id=$1", [racingOrder.id])
    ).rows[0].items.reduce((n: number, i: any) => n + i.weight * i.quantity, 0);
    assert.equal(
      afterRace.stock,
      racingStock.stock - (won === "shipped" ? grams : 0),
    );
    assert.equal(
      afterRace.reserved,
      racingStock.reserved - (won === "shipped" ? grams : 0),
    );
    console.log(
      "PASS R7C actual pg.Pool: cancellation-pause/dispatch race has one winner with consistent single stock consumption",
    );

    const unknownOrder = await readyCourierOrder();
    await assert.rejects(() =>
      initiateCourierBooking(
        {
          orderId: unknownOrder.id,
          provider: "steadfast",
          expectedRevision: 3,
          idempotencyKey: randomUUID(),
        },
        "test-admin",
        { customAdapter: new MockCourierAdapter({ mode: "timeout" }) },
      ),
    );
    const stockBefore = (
      await query("SELECT stock,reserved FROM products WHERE id='b'")
    ).rows[0];
    for (const action of ["hold", "reject"] as const)
      await assert.rejects(() =>
        reviewOrder(
          unknownOrder.id,
          {
            action,
            expectedRevision: 4,
            reason: "Cannot release an uncertain booking",
          },
          "test-admin",
        ),
      );
    await assert.rejects(() =>
      updateOrder(unknownOrder.id, "shipped", "test-admin", 4),
    );
    assert.deepEqual(
      (await query("SELECT stock,reserved FROM products WHERE id='b'")).rows[0],
      stockBefore,
    );
    console.log(
      "PASS R7C actual pg.Pool: unknown provider outcome fences dispatch/Hold/Reject with intact reservation and COD",
    );

    const revokedOrder = await readyCourierOrder(),
      downgrade = await pool.connect();
    await downgrade.query("BEGIN");
    await downgrade.query(
      "UPDATE users SET role='inventory' WHERE id='admin-b'",
    );
    let revoked: Promise<Response> | undefined;
    try {
      revoked = request(
        "admin/dispatch/book",
        {
          orderId: revokedOrder.id,
          provider: "manual",
          mode: "manual",
          expectedRevision: 3,
          idempotencyKey: randomUUID(),
        },
        "admin-b",
      );
      let blocked = false;
      for (let i = 0; i < 100; i++) {
        if (
          (
            await query(
              "SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE 'SELECT role FROM users%FOR SHARE%' AND pid<>pg_backend_pid()",
            )
          ).rows[0].n
        ) {
          blocked = true;
          break;
        }
        await delay(10);
      }
      assert(blocked, "Booking must wait for pending role downgrade");
      await downgrade.query("COMMIT");
      assert.equal((await revoked).status, 403);
      assert.equal(
        (
          await query(
            "SELECT count(*)::int AS n FROM courier_bookings WHERE order_id=$1",
            [revokedOrder.id],
          )
        ).rows[0].n,
        0,
      );
    } finally {
      await downgrade.query("ROLLBACK");
      downgrade.release();
      if (revoked) await revoked;
      await query("UPDATE users SET role='admin' WHERE id='admin-b'");
    }
    console.log(
      "PASS R7C actual pg.Pool/API: observed role-revocation waiter refuses booking before intent or stock mutation",
    );

    await query("CREATE ROLE r7c_filtered_reader NOLOGIN");
    await query("GRANT USAGE ON SCHEMA public TO r7c_filtered_reader");
    await query(
      "GRANT SELECT ON courier_bookings,courier_booking_commands TO r7c_filtered_reader",
    );
    const filtered = await pool.connect();
    try {
      await filtered.query("SET ROLE r7c_filtered_reader");
      assert.equal(
        (
          await filtered.query(
            "SELECT count(*)::int AS n FROM courier_bookings",
          )
        ).rows[0].n,
        0,
      );
      await assert.rejects(
        () => assertCourierVisibility(filtered),
        /private database access/,
      );
      await assert.rejects(
        () => assertCourierDispatchClear(filtered, { id: unknownOrder.id }),
        /private database access/,
      );
    } finally {
      await filtered.query("RESET ROLE");
      filtered.release();
    }
    console.log(
      "PASS R7C actual PostgreSQL: RLS-filtered ledger/receipts cannot clear dispatch eligibility",
    );

    const event = (
      await query(
        "SELECT id FROM notification_outbox WHERE order_id=$1 AND channel='sms' AND kind='received'",
        [order.id],
      )
    ).rows[0].id;
    await query("UPDATE notification_outbox SET status='pending' WHERE id=$1", [
      event,
    ]);
    let calls = 0;
    const adapter = {
      async send() {
        calls++;
        return { confirmed: true, providerId: "fake-pg-only" };
      },
    };
    const workers = await Promise.all([
      processOutboxBatch({ limit: 1, adapter }),
      processOutboxBatch({ limit: 1, adapter }),
    ]);
    assert.equal(calls, 1);
    assert.equal(
      workers.reduce((s, r) => s + r.confirmed, 0),
      1,
    );
    const late = (
      await query(
        "SELECT id FROM notification_outbox WHERE order_id=$1 AND channel='email' AND kind='received'",
        [order.id],
      )
    ).rows[0].id;
    await query("UPDATE notification_outbox SET status='pending' WHERE id=$1", [
      late,
    ]);
    let reject!: (error: unknown) => void, started!: () => void;
    const entered = new Promise<void>((r) => (started = r));
    const active = processOutboxBatch({
      limit: 1,
      adapter: {
        send() {
          started();
          return new Promise<any>((_, r) => (reject = r));
        },
      },
    });
    await entered;
    await query(
      "UPDATE notification_outbox SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1",
      [late],
    );
    assert.equal((await processOutboxBatch()).recovered, 1);
    reject(new ConfirmedNotSent());
    const outcome = await active;
    assert.equal(outcome.retry, 0);
    assert.equal(outcome.unknown, 1);
    assert.equal(
      (
        await query("SELECT status FROM notification_outbox WHERE id=$1", [
          late,
        ])
      ).rows[0].status,
      "unknown",
    );
    console.log(
      "PASS actual pg.Pool: simultaneous outbox workers, stable event identity and expired late-failure lease quarantine",
    );
  }
} finally {
  await close();
}
