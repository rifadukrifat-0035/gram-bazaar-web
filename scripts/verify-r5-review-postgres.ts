import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { initialize, query, database, close, transaction } from "../backend/lib/db";
import { createOrder, updateOrder } from "../backend/lib/orders";
import { writeCart } from "../backend/lib/cart";
import {
  processOutboxBatch,
  ConfirmedNotSent,
  enqueueBusinessEvent,
} from "../backend/lib/outbox";
import { hash } from "../backend/lib/auth";
import { POST } from "../frontend/app/api/[...path]/route";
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
    await holder.query("BEGIN");
    await holder.query("SELECT id FROM users WHERE id='customer' FOR UPDATE");
    const purchased = createOrder(checkout, "customer");
    let waiting = false;
    for (let i = 0; i < 100; i++) {
      if (
        (
          await query(
            "SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE 'SELECT id FROM users%' AND pid<>pg_backend_pid()",
          )
        ).rows[0].n
      ) {
        waiting = true;
        break;
      }
      await delay(10);
    }
    assert(
      waiting,
      "Checkout must be queued on the account row before the stale writer",
    );
    const stale = Promise.allSettled([
      writeCart("customer", [{ id: "a", weight: 500, quantity: 2 }], 1),
    ]);
    await holder.query("COMMIT");
    holder.release();
    await purchased;
    const save = await stale;
    assert.equal(save[0].status, "rejected");
    const cart = (
      await query("SELECT items,revision FROM carts WHERE user_id='customer'")
    ).rows[0];
    assert.deepEqual(cart.items, []);
    assert.equal(cart.revision, 2);
    const order = retries[0];
    for (const state of ["confirmed", "packing", "ready"])
      await updateOrder(order.id, state, "test-admin");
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
