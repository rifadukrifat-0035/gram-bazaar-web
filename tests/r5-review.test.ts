import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { createOrder, reviewOrder, updateOrder } from "../lib/orders";
import { GET, POST } from "../app/api/[...path]/route";
import { processOutboxBatch, ConfirmedNotSent } from "../lib/outbox";
let dir: string;
const rates = {
  home: { enabled: true, base: 10000, extra: 2000 },
  hub: { enabled: true, base: 5000, extra: 1000 },
  hubs: ["Test"],
};
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r5-review-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('test','Test','নমুনা')");
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES('item','item','Item','নমুনা','Test','নমুনা','test',50000,31400,100000)",
  );
  for (const [id, role] of [
    ["admin-a", "admin"],
    ["admin-b", "admin"],
    ["owner", "owner"],
    ["orders", "orders"],
    ["inventory", "inventory"],
    ["customer", "customer"],
  ]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$1,'unused',$3)",
      [id, id + "@example.test", role],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(id), id],
    );
  }
  await query("INSERT INTO settings VALUES('shipping',$1)", [
    JSON.stringify(rates),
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
    items: [{ id: "item", quantity: 1, weight: 500 }],
    customer: {
      name: "Review test",
      phone: "01700000000",
      email: "review@example.test",
      division: "Dhaka",
      district: "Dhaka",
      address: "Disposable review address",
    },
    method: "home",
    accepted: true,
  };
}
async function request(route: string, body?: unknown, actor = "admin-a") {
  return (body === undefined ? GET : POST)(
    new Request("http://localhost/api/" + route, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
        Cookie: "gram_session=" + actor,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ path: route.split("?")[0].split("/") }) },
  );
}
test("two independent admins cannot bypass shipping compare-and-swap by omitting the snapshot", async () => {
  const a = (await (await request("catalog")).json()).shipping,
    b = (await (await request("catalog", undefined, "admin-b")).json())
      .shipping;
  const next = { ...a, home: { ...a.home, base: 11000 } };
  assert.equal(
    (
      await request("admin/settings", {
        key: "shipping",
        value: next,
        expectedShipping: a,
      })
    ).status,
    200,
  );
  assert.equal(
    (await request("admin/settings", { key: "shipping", value: b }, "admin-b"))
      .status,
    409,
  );
  assert.equal(
    (
      await request(
        "admin/settings",
        { key: "shipping", value: b, expectedShipping: b },
        "admin-b",
      )
    ).status,
    409,
  );
  assert.deepEqual((await (await request("catalog")).json()).shipping, next);
  const fresh = (await (await request("catalog")).json()).shipping;
  assert.equal(
    (
      await request(
        "admin/settings",
        { key: "shipping", value: rates, expectedShipping: fresh },
        "admin-b",
      )
    ).status,
    200,
  );
});
test("shipment snapshots are mandatory for both initial creation and stale legacy replacement", async () => {
  const o = await createOrder(input());
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  for (const status of ["packing", "ready"])
    await updateOrder(o.id, status, "orders");
  const first = {
    courier: "Manual A",
    reference: "A",
    cost: 12300,
    costRecorded: true,
    notes: "Private operational note",
  };
  assert.equal(
    (await request("admin/order", { id: o.id, shipment: first }, "orders"))
      .status,
    409,
  );
  assert.equal(
    (
      await request(
        "admin/order",
        { id: o.id, shipment: first, expectedShipment: {} },
        "orders",
      )
    ).status,
    200,
  );
  const second = { ...first, reference: "B" };
  assert.equal(
    (await request("admin/order", { id: o.id, shipment: second }, "admin-b"))
      .status,
    409,
  );
  assert.equal(
    (
      await request(
        "admin/order",
        { id: o.id, shipment: second, expectedShipment: {} },
        "admin-b",
      )
    ).status,
    409,
  );
  const stored = await (await request("admin/order?id=" + o.id)).json();
  assert.equal(stored.shipment.reference, "A");
  assert.equal(stored.shipmentEvents.length, 1);
  assert.equal(
    (
      await request(
        "admin/order",
        { id: o.id, shipment: second, expectedShipment: stored.shipment },
        "admin-b",
      )
    ).status,
    200,
  );
});
test("procurement cost is restricted to owner/admin and inventory edits preserve the locked server cost", async () => {
  for (const role of ["owner", "admin-a", "admin-b"]) {
    const p = (
      await (await request("admin/products", undefined, role)).json()
    )[0];
    assert.equal(p.cost, 31400);
  }
  for (const role of ["inventory", "orders"]) {
    const p = (
      await (await request("admin/products", undefined, role)).json()
    )[0];
    assert(!Object.hasOwn(p, "cost"));
    assert(!Object.hasOwn(p, "cost_items"));
    assert.equal(p.stock, 100000);
  }
  const p = (
    await (await request("admin/products", undefined, "inventory")).json()
  )[0];
  const { gallery, ...inventory } = p;
  assert.equal(
    (
      await request(
        "admin/product",
        {
          ...inventory,
          stock: p.stock + 500,
          stock_reason: "Review inventory recount",
        },
        "inventory",
      )
    ).status,
    200,
  );
  assert.equal(
    (await query("SELECT cost FROM products WHERE id='item'")).rows[0].cost,
    31400,
  );
  assert.equal(
    (await request("admin/product", { ...inventory, cost: 0 }, "inventory"))
      .status,
    403,
  );
  assert.equal(
    (await request("admin/product", inventory, "orders")).status,
    403,
  );
  assert.equal(
    (await request("admin/products", undefined, "customer")).status,
    403,
  );
});
test("order staff keep COD and manual courier cost access but cannot read procurement snapshots", async () => {
  const v = input(),
    o = await createOrder(v);
  const full = await (await request("admin/order?id=" + o.id)).json();
  assert.equal(full.cost, 15700);
  const staff = await (
    await request("admin/order?id=" + o.id, undefined, "orders")
  ).json();
  assert(!Object.hasOwn(staff, "cost"));
  assert(!Object.hasOwn(staff, "cost_items"));
  assert.equal(staff.total, o.total);
  assert.equal(staff.payment, "pending");
  const tracked = await (
    await request("track", { id: o.id, token: v.token }, "customer")
  ).json();
  assert(!Object.hasOwn(tracked, "cost"));
  assert(!Object.hasOwn(tracked, "cost_items"));
  assert(!Object.hasOwn(tracked.items[0], "cost"));
  assert.equal(
    (await request("admin/order?id=" + o.id, undefined, "inventory")).status,
    403,
  );
});
async function queued() {
  const v = input(),
    o = await createOrder(v);
  const row = (
    await query(
      "SELECT id FROM notification_outbox WHERE order_id=$1 AND channel='sms'",
      [o.id],
    )
  ).rows[0];
  await query("UPDATE notification_outbox SET status='pending' WHERE id=$1", [
    row.id,
  ]);
  return row.id as string;
}
async function expire(id: string) {
  await query(
    "UPDATE notification_outbox SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1",
    [id],
  );
  assert.equal((await processOutboxBatch()).recovered, 1);
}
test("late provider confirmation after recovered lease cannot overwrite unknown or claim confirmation", async () => {
  const id = await queued();
  let resolve!: (value: any) => void;
  let started!: () => void;
  const entered = new Promise<void>((r) => (started = r));
  const worker = processOutboxBatch({
    limit: 1,
    adapter: {
      send() {
        started();
        return new Promise<any>((r) => (resolve = r));
      },
    },
  });
  await entered;
  await expire(id);
  resolve({ confirmed: true, providerId: "local-late-confirmation" });
  const result = await worker;
  assert.equal(result.confirmed, 0);
  assert.equal(result.unknown, 1);
  const row = (
    await query(
      "SELECT status,external_id FROM notification_outbox WHERE id=$1",
      [id],
    )
  ).rows[0];
  assert.equal(row.status, "unknown");
  assert.equal(row.external_id, null);
  assert.equal((await processOutboxBatch()).processed, 0);
});
test("late confirmed-not-sent after lost lease cannot reactivate an unknown event", async () => {
  const id = await queued();
  let reject!: (error: any) => void;
  let started!: () => void;
  const entered = new Promise<void>((r) => (started = r));
  const worker = processOutboxBatch({
    limit: 1,
    adapter: {
      send() {
        started();
        return new Promise<any>((_, r) => (reject = r));
      },
    },
  });
  await entered;
  await expire(id);
  reject(new ConfirmedNotSent());
  const result = await worker;
  assert.equal(result.retry, 0);
  assert.equal(result.unknown, 1);
  assert.equal(
    (await query("SELECT status FROM notification_outbox WHERE id=$1", [id]))
      .rows[0].status,
    "unknown",
  );
});
test("late timeout result and superseded lease never fabricate worker success", async () => {
  const id = await queued();
  let resolve!: (value: any) => void;
  let calls = 0;
  const result = await processOutboxBatch({
    limit: 1,
    timeoutMs: 10,
    adapter: {
      send() {
        calls++;
        return new Promise<any>((r) => (resolve = r));
      },
    },
  });
  assert.equal(result.unknown, 1);
  resolve({ confirmed: true, providerId: "local-after-timeout" });
  await Promise.resolve();
  assert.equal((await processOutboxBatch()).processed, 0);
  assert.equal(calls, 1);
  assert.equal(
    (await query("SELECT status FROM notification_outbox WHERE id=$1", [id]))
      .rows[0].status,
    "unknown",
  );
  const other = await queued();
  const swapped = await processOutboxBatch({
    limit: 1,
    adapter: {
      async send() {
        await query(
          "UPDATE notification_outbox SET lease_token='superseded' WHERE id=$1",
          [other],
        );
        return { confirmed: true, providerId: "local-stale-lease" };
      },
    },
  });
  assert.equal(swapped.confirmed, 0);
  assert.equal(swapped.unknown, 1);
});

test("inventory stale drafts preserve a newer owner cost and malformed snapshots do not bypass conflicts", async () => {
  const product = (
    await (await request("admin/products", undefined, "inventory")).json()
  )[0];
  const { gallery, ...draft } = product;
  await query("UPDATE products SET cost=42800 WHERE id='item'");
  assert.equal(
    (await request("admin/product", draft, "inventory")).status,
    200,
  );
  assert.equal(
    (await query("SELECT cost FROM products WHERE id='item'")).rows[0].cost,
    42800,
  );
  await query("UPDATE products SET cost=31400 WHERE id='item'");
  assert.equal(
    (
      await request(
        "admin/settings",
        { key: "shipping", value: rates, expectedShipping: null },
        "admin-b",
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        "admin/settings",
        { key: "shipping", value: rates, expectedShipping: {} },
        "admin-b",
      )
    ).status,
    409,
  );
});
test("expired completion before recovery and nonboolean provider confirmation cannot claim success", async () => {
  const expired = await queued();
  const result = await processOutboxBatch({
    limit: 1,
    adapter: {
      async send() {
        await query(
          "UPDATE notification_outbox SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1",
          [expired],
        );
        return { confirmed: true, providerId: "local-expired" };
      },
    },
  });
  assert.equal(result.confirmed, 0);
  assert.equal(result.unknown, 1);
  assert.equal(
    (
      await query("SELECT status FROM notification_outbox WHERE id=$1", [
        expired,
      ])
    ).rows[0].status,
    "unknown",
  );
  const invalid = await queued();
  const bad = await processOutboxBatch({
    limit: 1,
    adapter: {
      async send() {
        return { confirmed: "yes", providerId: "local-invalid" } as any;
      },
    },
  });
  assert.equal(bad.confirmed, 0);
  assert.equal(bad.unknown, 1);
  assert.equal(
    (
      await query("SELECT external_id FROM notification_outbox WHERE id=$1", [
        invalid,
      ])
    ).rows[0].external_id,
    null,
  );
});
