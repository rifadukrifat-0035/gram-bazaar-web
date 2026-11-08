import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close, database } from "../lib/db";
import { createOrder, reviewOrder } from "../lib/orders";
import { hash } from "../lib/auth";
import { GET, POST } from "../app/api/[...path]/route";
let directory: string;
before(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "gram-r7b-review-"));
  process.env.DATA_DIR = directory;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('review','Review','পর্যালোচনা')");
  for (const role of ["owner", "admin", "orders", "inventory", "customer"]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$1,'unused',$1)",
      [role, role + "@example.test"],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(role), role],
    );
  }
  await query("INSERT INTO settings VALUES('shipping',$1)", [
    JSON.stringify({
      home: { enabled: true, base: 10000, extra: 1000 },
      hub: { enabled: true, base: 5000, extra: 1000 },
      hubs: ["Test hub"],
    }),
  ]);
});
after(async () => {
  await close();
  await rm(directory, { recursive: true, force: true });
});
async function request(route: string, body?: unknown, role = "orders") {
  return (body === undefined ? GET : POST)(
    new Request("http://localhost/api/" + route, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
        Cookie: "gram_session=" + role,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ path: route.split("?")[0].split("/") }) },
  );
}
async function fixture() {
  const id = "review-" + randomUUID();
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES($1,$1,'Review product','নমুনা','Test','নমুনা','review',50000,30000,2000)",
    [id],
  );
  const input = {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [{ id, weight: 500, quantity: 1 }],
    customer: {
      name: "Synthetic review customer",
      phone: "01700000000",
      division: "Dhaka",
      district: "Dhaka",
      address: "Disposable review address",
    },
    method: "home",
    accepted: true,
  };
  const order = await createOrder(input);
  return { ...order, productId: id, input };
}
const checks = { contactVerified: true, productsReady: true };
async function review(
  id: string,
  action: string,
  expectedRevision: number,
  extra: object = {},
) {
  return request("admin/order", {
    id,
    review: { action, expectedRevision, ...extra },
  });
}
async function detail(id: string) {
  return (await request("admin/order?id=" + id)).json();
}
async function balance(id: string) {
  return (await query("SELECT stock,reserved FROM products WHERE id=$1", [id]))
    .rows[0];
}
test("R7B checkout is pending verification and legacy status changes cannot approve or dispatch", async () => {
  const o = await fixture(),
    d = await detail(o.id);
  assert.equal(d.review_status, "pending");
  assert.equal(d.review_revision, 0);
  for (const status of ["confirmed", "packing", "ready", "shipped"])
    assert.equal(
      (await request("admin/order", { id: o.id, status, expectedRevision: 0 }))
        .status,
      400,
    );
  assert.deepEqual(await balance(o.productId), { stock: 2000, reserved: 500 });
  assert.equal((await detail(o.id)).status, "awaiting");
});
test("R7B approval requires explicit checks, revision and a permitted role", async () => {
  const o = await fixture();
  for (const value of [
    { action: "approve" },
    { action: "approve", expectedRevision: 0 },
    {
      action: "approve",
      expectedRevision: 0,
      checks: { ...checks, productsReady: false },
    },
  ])
    assert.equal(
      (await request("admin/order", { id: o.id, review: value })).status,
      400,
    );
  for (const role of ["customer", "inventory", "missing"]) {
    assert.equal(
      (
        await request(
          "admin/order",
          {
            id: o.id,
            review: { action: "approve", expectedRevision: 0, checks },
          },
          role,
        )
      ).status,
      403,
    );
    assert.equal(
      (await request("admin/order?id=" + o.id, undefined, role)).status,
      403,
    );
  }
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 200);
  const d = await detail(o.id);
  assert.equal(d.status, "confirmed");
  assert.equal(d.review_status, "approved");
  assert.equal(d.review_revision, 1);
  assert.equal(d.review_history[0].actor, "orders");
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 409);
  assert.equal((await detail(o.id)).review_history.length, 1);
  assert.deepEqual(await balance(o.productId), { stock: 2000, reserved: 500 });
});
test("R7B hold retains reservations, resume requires fresh approval, stale requests cannot bypass it", async () => {
  const o = await fixture();
  assert.equal(
    (await review(o.id, "hold", 0, { reason: "Verify recipient availability" }))
      .status,
    200,
  );
  assert.equal((await detail(o.id)).review_status, "hold");
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        status: "packing",
        expectedRevision: 1,
      })
    ).status,
    400,
  );
  assert.equal((await review(o.id, "approve", 1, { checks })).status, 400);
  assert.equal((await review(o.id, "resume", 1)).status, 200);
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 409);
  assert.equal((await review(o.id, "approve", 2, { checks })).status, 200);
  for (const [i, status] of ["packing", "ready", "shipped"].entries())
    assert.equal(
      (
        await request("admin/order", {
          id: o.id,
          status,
          expectedRevision: 3 + i,
        })
      ).status,
      200,
    );
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        status: "shipped",
        expectedRevision: 5,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await review(o.id, "hold", 6, {
        reason: "Too late for pre-dispatch hold",
      })
    ).status,
    400,
  );
  assert.deepEqual(await balance(o.productId), { stock: 1500, reserved: 0 });
  const d = await detail(o.id);
  assert.equal(d.payment, "pending");
  assert.deepEqual(d.shipment, {});
  const tracked = await (
    await request("track", { id: o.id, token: o.input.token }, "customer")
  ).json();
  assert.equal(tracked.review_status, "approved");
  assert.equal(tracked.status, "shipped");
  for (const key of ["review_revision", "review_history", "actor", "reason"])
    assert.equal(tracked[key], undefined);
  assert(!JSON.stringify(tracked).includes("Verify recipient"));
});
test("R7B concurrent rejection releases exactly once and preserves private audit history", async () => {
  const o = await fixture();
  assert.equal((await review(o.id, "reject", 0)).status, 400);
  const outcomes = await Promise.all([
    review(o.id, "reject", 0, { reason: "Customer declined verification" }),
    review(o.id, "reject", 0, { reason: "Customer declined verification" }),
  ]);
  assert.deepEqual(outcomes.map((r) => r.status).sort(), [200, 409]);
  assert.deepEqual(await balance(o.productId), { stock: 2000, reserved: 0 });
  const d = await detail(o.id);
  assert.equal(d.status, "cancelled");
  assert.equal(d.review_status, "rejected");
  assert.equal(d.review_history.length, 1);
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS n FROM inventory WHERE order_id=$1 AND kind='release'",
        [o.id],
      )
    ).rows[0].n,
    1,
  );
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS n FROM audit WHERE action='order.review' AND detail->>'id'=$1",
        [o.id],
      )
    ).rows[0].n,
    1,
  );
});
test("R7B competing approval/rejection has one winner and no silent replay", async () => {
  const o = await fixture();
  const results = await Promise.all([
    review(o.id, "approve", 0, { checks }),
    review(o.id, "reject", 0, { reason: "Verification was not completed" }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const d = await detail(o.id);
  assert.equal(d.review_revision, 1);
  assert.equal(d.review_history.length, 1);
  assert.equal(
    (await balance(o.productId)).reserved,
    d.review_status === "approved" ? 500 : 0,
  );
});
test("R7B product availability is checked on approval and again before dispatch", async () => {
  const o = await fixture();
  await query("UPDATE products SET status='seasonal' WHERE id=$1", [
    o.productId,
  ]);
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 400);
  assert.equal((await detail(o.id)).review_revision, 0);
  await query("UPDATE products SET status='active' WHERE id=$1", [o.productId]);
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 200);
  for (const [i, status] of ["packing", "ready"].entries())
    assert.equal(
      (
        await request("admin/order", {
          id: o.id,
          status,
          expectedRevision: 1 + i,
        })
      ).status,
      200,
    );
  await query("UPDATE products SET status='discontinued' WHERE id=$1", [
    o.productId,
  ]);
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        status: "shipped",
        expectedRevision: 3,
      })
    ).status,
    400,
  );
  assert.deepEqual(await balance(o.productId), { stock: 2000, reserved: 500 });
  assert.equal((await detail(o.id)).status, "ready");
});
test("R7B manual references cannot imply booking before approval and packing readiness", async () => {
  const o = await fixture(),
    shipment = {
      courier: "Manual courier",
      reference: "SYNTHETIC",
      cost: 0,
      status: "recorded",
    };
  assert.equal(
    (await request("admin/order", { id: o.id, expectedShipment: {}, shipment }))
      .status,
    400,
  );
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 200);
  assert.equal(
    (await request("admin/order", { id: o.id, expectedShipment: {}, shipment }))
      .status,
    400,
  );
  for (const [i, status] of ["packing", "ready"].entries())
    assert.equal(
      (
        await request("admin/order", {
          id: o.id,
          status,
          expectedRevision: 1 + i,
        })
      ).status,
      200,
    );
  assert.equal(
    (await request("admin/order", { id: o.id, expectedShipment: {}, shipment }))
      .status,
    200,
  );
  assert.equal((await detail(o.id)).payment, "pending");
  assert.equal((await detail(o.id)).status, "ready");
});
test("R7B daily pending queue uses Dhaka boundaries, validated review filters and scoped cursors", async () => {
  const earlier = await fixture(),
    today = await fixture(),
    later = await fixture();
  await query(
    "UPDATE orders SET created_at='2026-11-07T17:59:59Z' WHERE id=$1",
    [earlier.id],
  );
  await query(
    "UPDATE orders SET created_at='2026-11-07T18:00:00Z' WHERE id=$1",
    [today.id],
  );
  await query(
    "UPDATE orders SET created_at='2026-11-08T18:00:00Z' WHERE id=$1",
    [later.id],
  );
  const page = await (
    await request(
      "admin/orders?versioned=1&review=pending&from=2026-11-08&to=2026-11-08&limit=100",
    )
  ).json();
  assert(page.items.some((o: any) => o.id === today.id));
  assert(
    !page.items.some((o: any) => o.id === earlier.id || o.id === later.id),
  );
  assert(page.items.every((o: any) => o.review_status === "pending"));
  assert.equal((await request("admin/orders?review=bogus")).status, 400);
  const first = await (
    await request("admin/orders?versioned=1&review=pending&limit=1")
  ).json();
  assert(first.nextCursor);
  assert.equal(
    (
      await request(
        "admin/orders?versioned=1&review=hold&before=" +
          encodeURIComponent(first.nextCursor),
      )
    ).status,
    400,
  );
});

test("R7B held packed orders cannot dispatch after Resume until approved again", async () => {
  const o = await fixture();
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 200);
  for (const [i, status] of ["packing", "ready"].entries())
    assert.equal(
      (
        await request("admin/order", {
          id: o.id,
          status,
          expectedRevision: 1 + i,
        })
      ).status,
      200,
    );
  assert.equal(
    (
      await review(o.id, "hold", 3, {
        reason: "Recheck parcel readiness before dispatch",
      })
    ).status,
    200,
  );
  assert.equal((await review(o.id, "resume", 4)).status, 200);
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        status: "shipped",
        expectedRevision: 5,
      })
    ).status,
    400,
  );
  assert.equal((await review(o.id, "approve", 5, { checks })).status, 200);
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        status: "shipped",
        expectedRevision: 6,
      })
    ).status,
    200,
  );
  assert.deepEqual(await balance(o.productId), { stock: 1500, reserved: 0 });
});
test("R7B service RBAC, mixed actions, missing snapshots and current delivery rules fail closed", async () => {
  const o = await fixture();
  for (const actor of ["customer", "inventory", "missing"])
    await assert.rejects(
      () =>
        reviewOrder(
          o.id,
          { action: "approve", expectedRevision: 0, checks },
          actor,
        ),
      /Forbidden/,
    );
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        review: { action: "approve", expectedRevision: 0, checks },
        payment: "collected",
      })
    ).status,
    400,
  );
  assert.equal(
    (await request("admin/order", { id: o.id, status: "packing" })).status,
    400,
  );
  await query("UPDATE products SET delivery_rules=$1 WHERE id=$2", [
    JSON.stringify({ districts: ["Rajshahi"] }),
    o.productId,
  ]);
  assert.equal((await review(o.id, "approve", 0, { checks })).status, 400);
  await query("UPDATE products SET delivery_rules='{}' WHERE id=$1", [
    o.productId,
  ]);
  const old = (await query("SELECT value FROM settings WHERE key='shipping'"))
    .rows[0].value;
  try {
    await query("UPDATE settings SET value=$1 WHERE key='shipping'", [
      JSON.stringify({ ...old, home: { ...old.home, enabled: false } }),
    ]);
    assert.equal((await review(o.id, "approve", 0, { checks })).status, 400);
  } finally {
    await query("UPDATE settings SET value=$1 WHERE key='shipping'", [
      JSON.stringify(old),
    ]);
  }
  assert.equal((await detail(o.id)).review_revision, 0);
  assert.deepEqual(await balance(o.productId), { stock: 2000, reserved: 500 });
});
test("R7B legacy in-flight outcomes remain writable without fabricated approval or another reservation", async () => {
  const o = await fixture();
  await query(
    "UPDATE orders SET status='shipped',review_status='legacy' WHERE id=$1",
    [o.id],
  );
  await query("UPDATE products SET stock=1500,reserved=0 WHERE id=$1", [
    o.productId,
  ]);
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        status: "delivered",
        expectedRevision: 0,
      })
    ).status,
    200,
  );
  const d = await detail(o.id);
  assert.equal(d.review_status, "legacy");
  assert.deepEqual(d.review_history, []);
  assert.equal((await review(o.id, "approve", 1, { checks })).status, 400);
  assert.deepEqual(await balance(o.productId), { stock: 1500, reserved: 0 });
});

test("R7B checkout cannot self-approve and account status never exposes staff review metadata", async () => {
  const original = await fixture();
  const malicious = {
    ...original.input,
    key: randomUUID(),
    review_status: "approved",
    status: "ready",
    review_history: [{ actor: "owner" }],
  };
  const order = await createOrder(malicious, "customer");
  let d = await detail(order.id);
  assert.equal(d.status, "awaiting");
  assert.equal(d.review_status, "pending");
  assert.deepEqual(d.review_history, []);
  assert.equal(
    (
      await review(order.id, "hold", 0, {
        reason: "Private account verification canary",
      })
    ).status,
    200,
  );
  const account = await (
    await request("account?versioned=1", undefined, "customer")
  ).json();
  const owned = account.orders.find((o: any) => o.id === order.id);
  assert(owned);
  assert.equal(owned.review_status, "hold");
  assert.equal(owned.review_history, undefined);
  assert.equal(owned.review_revision, undefined);
  assert(
    !JSON.stringify(account).includes("Private account verification canary"),
  );
});

// Commit a real role downgrade between the handler's two authentication reads.
// All subsequent SQL and authorization are the actual application/PGlite code.
async function duringRoleDowngrade<T>(fn: () => Promise<T>): Promise<T> {
  const db: any = await database(),
    originalQuery = db.query;
  let reads = 0;
  db.query = async function (sql: string, args?: unknown[]) {
    const result = await originalQuery.call(this, sql, args);
    if (sql.startsWith("SELECT u.id,u.email,u.name,u.role") && ++reads === 1)
      await originalQuery.call(
        this,
        "UPDATE users SET role='orders' WHERE id='owner'",
      );
    return result;
  };
  try {
    return await fn();
  } finally {
    db.query = originalQuery;
    await query("UPDATE users SET role='owner' WHERE id='owner'");
  }
}
test("R7B role downgrade between authentication reads cannot expose procurement cost", async () => {
  const o = await fixture();
  const response = await duringRoleDowngrade(() =>
    request("admin/order?id=" + o.id, undefined, "owner"),
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).cost, undefined);
});
test("R7B role downgrade between authentication reads cannot collect COD", async () => {
  const o = await fixture();
  await query(
    "UPDATE orders SET status='delivered',review_status='legacy' WHERE id=$1",
    [o.id],
  );
  const response = await duringRoleDowngrade(() =>
    request("admin/order", { id: o.id, payment: "collected" }, "owner"),
  );
  assert.equal(response.status, 403);
  assert.equal((await detail(o.id)).payment, "pending");
});
