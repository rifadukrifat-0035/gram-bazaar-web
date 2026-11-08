import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, transaction, close } from "../lib/db";
import { createOrder, updateOrder, reviewOrder } from "../lib/orders";
import {
  enqueueBusinessEvent,
  lowStockEvent,
  listNotifications,
  acknowledgeNotification,
  operationalSweep,
  previewNotification,
  processOutboxBatch,
  ConfirmedNotSent,
} from "../lib/outbox";
let dir: string, order: any;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r5-notifications-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('test','Test','নমুনা')");
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,threshold) VALUES('item','item','Item','নমুনা','Test','নমুনা','test',50000,30000,100000,500)",
  );
  await query(
    "INSERT INTO users(id,email,name,password,role) VALUES('owner','owner@example.test','Owner','unused','owner')",
  );
  await query("INSERT INTO settings VALUES('shipping',$1)", [
    JSON.stringify({
      home: { enabled: true, base: 10000, extra: 2000 },
      hub: { enabled: true, base: 5000, extra: 1000 },
      hubs: ["Test hub"],
    }),
  ]);
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});
function input() {
  return {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    locale: "en",
    items: [{ id: "item", quantity: 1, weight: 500 }],
    customer: {
      name: "Sensitive person",
      phone: "01700000000",
      email: "private@example.test",
      division: "Dhaka",
      district: "Dhaka",
      address: "Private address",
    },
    method: "home",
    accepted: true,
  };
}
const url = (q = "") =>
  new URL("http://localhost/api/admin/notifications?" + q);
async function queued(key: string) {
  await transaction((db) =>
    enqueueBusinessEvent(db, {
      key,
      kind: "received",
      orderId: order.id,
      customerNotification: true,
    }),
  );
  await query(
    "UPDATE notification_outbox SET status='pending' WHERE event_key=$1 AND channel='sms'",
    [key],
  );
  return (
    await query(
      "SELECT * FROM notification_outbox WHERE event_key=$1 AND channel='sms'",
      [key],
    )
  ).rows[0];
}
test("transactional order events are unique on checkout retry and rollback does not leak events", async () => {
  const request = input();
  order = await createOrder(request);
  await createOrder(request);
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS count FROM notification_outbox WHERE order_id=$1",
        [order.id],
      )
    ).rows[0].count,
    3,
  );
  await assert.rejects(
    transaction(async (db) => {
      await enqueueBusinessEvent(db, {
        key: "rollback",
        kind: "low_stock",
        productId: "item",
      });
      throw new Error("rollback");
    }),
  );
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS count FROM notification_outbox WHERE event_key='rollback'",
      )
    ).rows[0].count,
    0,
  );
  await reviewOrder(
    order.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "owner",
  );
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS count FROM notification_outbox WHERE order_id=$1 AND kind='confirmed'",
        [order.id],
      )
    ).rows[0].count,
    3,
  );
});
test("disabled worker never reports sending and internal acknowledgment is idempotent and private", async () => {
  const row = await queued("disabled");
  const result = await processOutboxBatch();
  assert.equal(result.disabled, 1);
  assert.equal(result.confirmed, 0);
  const stored = (
    await query("SELECT * FROM notification_outbox WHERE id=$1", [row.id])
  ).rows[0];
  assert.equal(stored.status, "disabled");
  assert.equal(stored.attempts, 0);
  const page = await listNotifications(url(), "orders");
  assert(!JSON.stringify(page).includes("01700000000"));
  assert(!JSON.stringify(page).includes("private@example.test"));
  assert(!JSON.stringify(page).includes("Private address"));
  await acknowledgeNotification(row.id, { id: "owner", role: "owner" });
  await acknowledgeNotification(row.id, { id: "owner", role: "owner" });
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS count FROM audit WHERE action='notification.acknowledged'",
      )
    ).rows[0].count,
    1,
  );
  assert.equal(
    (
      await query("SELECT status FROM notification_outbox WHERE id=$1", [
        row.id,
      ])
    ).rows[0].status,
    "disabled",
  );
  for (const locale of ["bn", "en"] as const) {
    const value = await previewNotification(row.id, "orders", locale);
    assert(value.message.includes(order.id));
    assert(!value.message.includes("01700000000"));
    assert.equal(value.deliveryEnabled, false);
  }
  await assert.rejects(listNotifications(url(), "customer"), /Forbidden/);
  await assert.rejects(
    previewNotification(row.id, "inventory", "bn"),
    /Forbidden/,
  );
});
test("concurrent fake workers deliver each claimed event once with stable idempotency identity", async () => {
  const row = await queued("concurrent");
  const ids: string[] = [];
  const adapter = {
    async send(value: any) {
      ids.push(value.idempotencyKey);
      return { confirmed: true, providerId: "fake-local-confirmation" };
    },
  };
  const results = await Promise.all([
    processOutboxBatch({ limit: 1, adapter }),
    processOutboxBatch({ limit: 1, adapter }),
  ]);
  assert.equal(
    results.reduce((s, r) => s + r.confirmed, 0),
    1,
  );
  assert.deepEqual(ids, [row.id]);
  assert.equal(
    (
      await query("SELECT attempts FROM notification_outbox WHERE id=$1", [
        row.id,
      ])
    ).rows[0].attempts,
    1,
  );
});
test("confirmed no-send uses increasing backoff with five-attempt limit", async () => {
  const row = await queued("retry");
  const adapter = {
    async send() {
      throw new ConfirmedNotSent();
    },
  };
  for (let attempt = 1; attempt <= 5; attempt++) {
    await query(
      "UPDATE notification_outbox SET next_attempt_at=now()-interval '1 second' WHERE id=$1",
      [row.id],
    );
    const result = await processOutboxBatch({ limit: 1, adapter });
    const stored = (
      await query(
        "SELECT *,extract(epoch FROM(next_attempt_at-updated_at))::int AS delay FROM notification_outbox WHERE id=$1",
        [row.id],
      )
    ).rows[0];
    assert.equal(stored.attempts, attempt);
    assert.equal(stored.status, attempt < 5 ? "retry" : "failed");
    assert.equal(stored.delay, 60 * 2 ** (attempt - 1));
    assert.equal(attempt < 5 ? result.retry : result.failed, 1);
  }
  assert.equal((await processOutboxBatch({ adapter })).processed, 0);
});
test("ambiguous provider results, timeout and expired leases remain unknown without automatic resend", async () => {
  const adapters = [
    {
      async send() {
        return { confirmed: false, providerId: "" };
      },
    },
    {
      async send() {
        throw new Error("secret recipient must never reach error log");
      },
    },
    {
      async send() {
        return new Promise<any>(() => {});
      },
    },
  ];
  for (let i = 0; i < adapters.length; i++) {
    const row = await queued("unknown-" + i);
    assert.equal(
      (
        await processOutboxBatch({
          limit: 1,
          adapter: adapters[i],
          timeoutMs: 10,
        })
      ).unknown,
      1,
    );
    const stored = (
      await query("SELECT * FROM notification_outbox WHERE id=$1", [row.id])
    ).rows[0];
    assert.equal(stored.status, "unknown");
    assert(!stored.failure_category.includes("secret"));
  }
  const row = await queued("expired");
  await query(
    "UPDATE notification_outbox SET status='processing',attempts=1,lease_until=now()-interval '1 second' WHERE id=$1",
    [row.id],
  );
  assert.equal((await processOutboxBatch()).recovered, 1);
  assert.equal((await processOutboxBatch()).processed, 0);
});
test("low-stock crossing and bounded manual aging sweeps deduplicate without releasing reservations", async () => {
  await transaction(async (db) => {
    for (let i = 0; i < 2; i++)
      await lowStockEvent(db, {
        key: "crossing",
        productId: "item",
        before: 501,
        after: 500,
        threshold: 500,
      });
    await lowStockEvent(db, {
      key: "not-crossing",
      productId: "item",
      before: 500,
      after: 400,
      threshold: 500,
    });
  });
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS count FROM notification_outbox WHERE event_key='crossing'",
      )
    ).rows[0].count,
    1,
  );
  const aging = await createOrder(input());
  await query(
    "UPDATE orders SET created_at=now()-interval '10 days' WHERE id=$1",
    [aging.id],
  );
  const before = (await query("SELECT reserved FROM products WHERE id='item'"))
    .rows[0].reserved;
  await operationalSweep();
  await operationalSweep();
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS count FROM notification_outbox WHERE order_id=$1 AND kind='aging_review'",
        [aging.id],
      )
    ).rows[0].count,
    1,
  );
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id='item'")).rows[0]
      .reserved,
    before,
  );
  const inventory = await listNotifications(url(), "inventory");
  assert(inventory.items.every((r: any) => r.kind === "low_stock"));
  await assert.rejects(operationalSweep(0));
});
test("notification chronological pages preserve ties and reject changed filters or injected cursors", async () => {
  const page = await listNotifications(url("limit=2"), "owner");
  assert.equal(page.items.length, 2);
  assert(page.nextCursor);
  const next = await listNotifications(
    url("limit=2&before=" + page.nextCursor),
    "owner",
  );
  assert(
    !next.items.some((r: any) => page.items.some((p: any) => p.id === r.id)),
  );
  await assert.rejects(
    listNotifications(
      url("limit=2&status=disabled&before=" + page.nextCursor),
      "owner",
    ),
    /Invalid page/,
  );
  await assert.rejects(listNotifications(url("limit=999"), "owner"));
  await assert.rejects(listNotifications(url("before=%27%3BDROP"), "owner"));
});
