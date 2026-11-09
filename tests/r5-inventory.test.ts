import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { createOrder, updateOrder, reviewOrder } from "../lib/orders";
import { adjustInventory, inventoryOverview } from "../lib/inventory";
import { purchaseRules, quantityAllowed } from "../lib/purchase-rules";
import { hash } from "../lib/auth";
import { GET, POST } from "../app/api/[...path]/route";
let directory: string;
before(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "gram-r5-stock-"));
  process.env.DATA_DIR = directory;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('test','Test','নমুনা')");
  for (const role of ["owner", "inventory", "orders", "customer"]) {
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
async function product(id: string, stock = 10000) {
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES($1,$1,$1,'নমুনা পণ্য','Test','নমুনা','test',50000,30000,$2)",
    [id, stock],
  );
  return (await query("SELECT * FROM products WHERE id=$1", [id])).rows[0];
}
function input(id: string, quantity = 1, weight = 500) {
  return {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [{ id, weight, quantity }],
    customer: {
      name: "Stock test",
      phone: "01700000000",
      division: "Rajshahi",
      district: "Rajshahi",
      address: "Disposable stock test address",
    },
    method: "home",
    accepted: true,
  };
}
async function request(route: string, body?: unknown, role = "owner") {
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
    { params: Promise.resolve({ path: route.split("/") }) },
  );
}
test("legacy quantity defaults survive repeated migrations and valid ordinary orders", async () => {
  const p = await product("legacy-r5");
  assert.deepEqual(purchaseRules(p), {
    min_quantity: 1,
    max_quantity: 50,
    quantity_step: 1,
  });
  assert.equal(p.quarantined, 0);
  await initialize();
  const order = await createOrder(input(p.id));
  await updateOrder(order.id, "cancelled", "owner");
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id=$1", [p.id])).rows[0]
      .reserved,
    0,
  );
});
test("quantity minimum maximum and step are authoritative across duplicate package lines", async () => {
  const p = await product("rules");
  await query(
    "UPDATE products SET min_quantity=3,max_quantity=9,quantity_step=2 WHERE id=$1",
    [p.id],
  );
  for (const count of [1, 2, 4, 10])
    await assert.rejects(() => createOrder(input(p.id, count)), /Quantity/);
  const duplicate = input(p.id, 2);
  duplicate.items.push({ ...duplicate.items[0] });
  await assert.rejects(() => createOrder(duplicate), /Quantity/);
  const valid = input(p.id, 3),
    order = await createOrder(valid);
  assert.deepEqual(await createOrder(valid), order);
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id=$1", [p.id])).rows[0]
      .reserved,
    1500,
  );
  await updateOrder(order.id, "cancelled", "owner");
  assert.equal(
    quantityAllowed({ min_quantity: 3, max_quantity: 9, quantity_step: 2 }, 5),
    true,
  );
});
test("product rule edits preserve old-client configuration and require audited stock reasons", async () => {
  const p = await product("editing");
  const body = {
    ...p,
    featured: false,
    min_quantity: 3,
    max_quantity: 9,
    quantity_step: 2,
  };
  assert.equal((await request("admin/product", body)).status, 200);
  const {
    min_quantity: _min,
    max_quantity: _max,
    quantity_step: _step,
    ...legacy
  } = p;
  assert.equal(
    (await request("admin/product", { ...legacy, featured: false })).status,
    200,
  );
  assert.equal(
    (await query("SELECT min_quantity FROM products WHERE id=$1", [p.id]))
      .rows[0].min_quantity,
    3,
  );
  const { cost: _privateCost, gallery: _gallery, ...inventoryBody } = body;
  assert.equal(
    (await request("admin/product", inventoryBody, "inventory")).status,
    200,
  );
  assert.equal(
    (
      await request(
        "admin/product",
        { ...inventoryBody, min_quantity: 1 },
        "inventory",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        "admin/product",
        { ...inventoryBody, package_unit: "g" },
        "inventory",
      )
    ).status,
    403,
  );
  assert.equal(
    (await request("admin/product", { ...body, stock: 11000 })).status,
    400,
  );
  assert.equal(
    (
      await request("admin/product", {
        ...body,
        stock: 11000,
        stock_reason: "Verified stock recount",
      })
    ).status,
    200,
  );
  assert.equal(
    (await query("SELECT reason FROM inventory WHERE product_id=$1", [p.id]))
      .rows[0].reason,
    "Verified stock recount",
  );
  assert.equal(
    (await request("admin/product", { ...body, max_quantity: 8 })).status,
    400,
  );
});
test("returned parcels remain quarantined, duplicate receipts cannot inflate stock and resale needs owner approval", async () => {
  const p = await product("returns"),
    o = await createOrder(input(p.id, 1, 1000));
  for (const status of ["confirmed", "packing", "ready", "shipped", "returned"])
    await (status === "confirmed"
      ? reviewOrder(
          o.id,
          {
            action: "approve",
            expectedRevision: 0,
            checks: { contactVerified: true, productsReady: true },
          },
          "owner",
        )
      : updateOrder(o.id, status, "owner"));
  const before = (await query("SELECT stock FROM products WHERE id=$1", [p.id]))
    .rows[0].stock;
  const movement = {
    key: randomUUID(),
    productId: p.id,
    kind: "return_quarantine",
    grams: 1000,
    reason: "Received sealed returned parcel",
    orderId: o.id,
  };
  const result = await adjustInventory(movement, {
    id: "inventory",
    role: "inventory",
  });
  assert.equal(result.stock, before);
  assert.equal(result.quarantined, 1000);
  assert.deepEqual(
    await adjustInventory(movement, { id: "inventory", role: "inventory" }),
    result,
  );
  await assert.rejects(
    () =>
      adjustInventory(
        { ...movement, key: randomUUID() },
        { id: "inventory", role: "inventory" },
      ),
    /exceeds/,
  );
  await assert.rejects(
    () =>
      adjustInventory(
        { ...movement, key: randomUUID(), kind: "resale", grams: 500 },
        { id: "inventory", role: "inventory" },
      ),
    /Forbidden/,
  );
  const resale = await adjustInventory(
    {
      key: randomUUID(),
      productId: p.id,
      kind: "resale",
      grams: 500,
      reason: "Owner inspected and approved resale",
    },
    { id: "owner", role: "owner" },
  );
  assert.equal(resale.stock, before + 500);
  assert.equal(resale.quarantined, 500);
});
test("damage, spoilage and concurrent stock removal cannot consume reserved stock", async () => {
  const p = await product("damage", 2000);
  await createOrder(input(p.id, 2, 500));
  await assert.rejects(
    () =>
      adjustInventory(
        {
          key: randomUUID(),
          productId: p.id,
          kind: "spoiled",
          grams: 1500,
          reason: "Recorded spoilage after inspection",
        },
        { id: "inventory", role: "inventory" },
      ),
    /reserved stock/,
  );
  const damage = await adjustInventory(
    {
      key: randomUUID(),
      productId: p.id,
      kind: "damage_quarantine",
      grams: 500,
      reason: "Packaging damage during inspection",
    },
    { id: "inventory", role: "inventory" },
  );
  assert.equal(damage.stock, 1500);
  assert.equal(damage.quarantined, 500);
  const race = await product("stock-race", 1000);
  const results = await Promise.allSettled([
    createOrder(input(race.id, 2, 500)),
    adjustInventory(
      {
        key: randomUUID(),
        productId: race.id,
        kind: "correction_remove",
        grams: 500,
        reason: "Independent verified stock removal",
      },
      { id: "inventory", role: "inventory" },
    ),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const balance = (
    await query("SELECT stock,reserved FROM products WHERE id=$1", [race.id])
  ).rows[0];
  assert.ok(balance.stock >= balance.reserved);
});
test("aging visibility does not expire COD or release reservations and preorder remains disabled", async () => {
  const p = await product("aging"),
    o = await createOrder(input(p.id));
  await query(
    "UPDATE orders SET created_at=now()-interval '20 days' WHERE id=$1",
    [o.id],
  );
  const before = (
    await query("SELECT reserved FROM products WHERE id=$1", [p.id])
  ).rows[0].reserved;
  const overview = await inventoryOverview(7);
  assert.equal(overview.automaticExpiry, false);
  assert.equal(overview.preorders, false);
  assert.ok(overview.aging.some((row: any) => row.id === o.id));
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id=$1", [p.id])).rows[0]
      .reserved,
    before,
  );
  assert.equal(
    (await query("SELECT status FROM orders WHERE id=$1", [o.id])).rows[0]
      .status,
    "awaiting",
  );
  await query("UPDATE products SET status='coming' WHERE id=$1", [p.id]);
  await assert.rejects(
    () => createOrder({ ...input(p.id), preorder: true }),
    /unavailable/,
  );
});
test("inventory endpoints deny unauthorized roles without exposing customer records", async () => {
  for (const role of ["orders", "customer"])
    assert.equal(
      (await request("admin/inventory", undefined, role)).status,
      403,
    );
  const response = await (await request("admin/inventory")).json();
  assert.ok(!JSON.stringify(response.aging).includes("01700000000"));
  assert.ok(response.movements.length <= 50);
});
