import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { createOrder, updateOrder, reviewOrder } from "../lib/orders";
import { deliveryQuote, shipmentGrams, shippingSettingsSchema } from "../lib/shipping-rules";
import { courierAdapter, courierCapabilities } from "../lib/couriers";
import { GET, POST } from "../app/api/[...path]/route";
let dir: string;
const rates = {
  home: { enabled: true, base: 10000, outsideBase: 15000, extra: 2000 },
  hub: { enabled: true, base: 5000, outsideBase: 8000, extra: 1000 },
  hubs: ["Test hub"],
};
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r5-delivery-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('test','Test','নমুনা')");
  for (const id of ["item", "restricted", "huge"])
    await query(
      "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES($1,$1,$1,'নমুনা পণ্য','Test','নমুনা','test',50000,30000,100000000)",
      [id],
    );
  for (const role of ["owner", "orders", "inventory", "customer"]) {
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
    JSON.stringify(rates),
  ]);
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});
function input(id = "item", quantity = 1, weight = 500) {
  return {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [{ id, quantity, weight }],
    customer: {
      name: "Delivery test",
      phone: "01700000000",
      division: "Dhaka",
      district: "Dhaka",
      address: "Disposable delivery test address",
      hub: "Test hub",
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
    { params: Promise.resolve({ path: route.split("?")[0].split("/") }) },
  );
}
test("legacy district rates, merchant zones, bilingual aliases and weight caps use exact shared quotes", () => {
  assert.equal(deliveryQuote(rates, "home", 2500, "রাজশাহী").amount, 14000);
  assert.equal(deliveryQuote(rates, "home", 2500, "Dhaka").amount, 19000);
  const settings = {
    ...rates,
    allowUnlisted: false,
    zones: [
      {
        id: "dhaka",
        name_en: "Dhaka zone",
        name_bn: "ঢাকা এলাকা",
        districts: ["Dhaka", "ঢাকা"],
        enabled: true,
        maxGrams: 2000,
        home: { enabled: true, base: 9900, extra: 1000 },
      },
    ],
  };
  assert.equal(deliveryQuote(settings, "home", 1000, " ঢাকা ").amount, 9900);
  assert.equal(deliveryQuote(settings, "home", 2000, "DHAKA").amount, 10900);
  assert.throws(
    () => deliveryQuote(settings, "home", 2500, "Dhaka"),
    /weight limit/,
  );
  assert.throws(
    () => deliveryQuote(settings, "home", 500, "Bogus"),
    /not supported/,
  );
  assert.throws(
    () =>
      deliveryQuote(
        { ...rates, home: { ...rates.home, enabled: false } },
        "home",
        500,
        "Dhaka",
      ),
    /unavailable/,
  );
  assert.throws(
    () =>
      deliveryQuote(
        { ...rates, home: { ...rates.home, extra: 100000000 } },
        "home",
        100000000,
        "Dhaka",
      ),
    /money limits/,
  );
  assert.equal(
    shippingSettingsSchema.safeParse({
      ...settings,
      zones: [...settings.zones, { ...settings.zones[0], id: "other" }],
    }).success,
    false,
  );
});
test("checkout enforces snapshotted per-product destination method weight and current server rates", async () => {
  await query("UPDATE products SET delivery_rules=$1 WHERE id='restricted'", [
    JSON.stringify({
      districts: ["Dhaka", "ঢাকা"],
      methods: ["home"],
      maxGrams: 1000,
      couriers: ["pathao"],
      packaging_en: "Keep the supplied protective packaging",
    }),
  ]);
  const wrong = input("restricted");
  wrong.customer.district = "Rajshahi";
  await assert.rejects(() => createOrder(wrong), /destination/);
  await assert.rejects(
    () => createOrder({ ...input("restricted"), method: "hub" }),
    /delivery method/,
  );
  await assert.rejects(
    () => createOrder(input("restricted", 3, 500)),
    /weight limit/,
  );
  const valid = input("restricted", 1, 1000);
  const created = await createOrder({ ...valid, expectedTotal: 65000 });
  const stored = (
    await query("SELECT items,shipping FROM orders WHERE id=$1", [created.id])
  ).rows[0];
  assert.equal(stored.shipping, 15000);
  assert.deepEqual(stored.items[0].delivery_rules.couriers, ["pathao"]);
  await assert.rejects(
    () => createOrder({ ...input(), expectedTotal: 1 }),
    /Price changed/,
  );
});
test("shipping edits detect stale snapshots and legacy rate edits retain configured restrictions", async () => {
  const configured = {
    ...rates,
    allowUnlisted: false,
    zones: [
      {
        id: "dhaka",
        name_en: "Dhaka",
        name_bn: "ঢাকা",
        districts: ["Dhaka", "ঢাকা"],
        enabled: true,
      },
    ],
  };
  assert.equal(
    (
      await request("admin/settings", {
        key: "shipping",
        value: configured,
        expectedShipping: rates,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request("admin/settings", {
        key: "shipping",
        value: rates,
        expectedShipping: rates,
      })
    ).status,
    409,
  );
  assert.equal(
    (await request("admin/settings", { key: "shipping", value: rates })).status,
    409,
  );
  assert.equal(
    (
      await request("admin/settings", {
        key: "shipping",
        value: rates,
        expectedShipping: configured,
      })
    ).status,
    200,
  );
  const saved = (await query("SELECT value FROM settings WHERE key='shipping'"))
    .rows[0].value;
  assert.equal(saved.allowUnlisted, false);
  assert.deepEqual(saved.zones, configured.zones);
  await query("UPDATE settings SET value=$1 WHERE key='shipping'", [
    JSON.stringify(rates),
  ]);
});
test("manual shipment history, optimistic saves and public tracking preserve COD and privacy", async () => {
  const v = input(),
    o = await createOrder(v);
  const shipment = {
    courier: "Manually booked courier",
    reference: "TRACK-" + randomUUID(),
    provider: "manual",
    cost: 12550,
    costRecorded: true,
    status: "recorded",
    notes: "Private staff handling note",
  };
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
  assert.equal(
    (
      await request(
        "admin/order",
        { id: o.id, shipment, expectedShipment: {} },
        "orders",
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "admin/order",
        {
          id: o.id,
          shipment: { ...shipment, reference: "stale" },
          expectedShipment: {},
        },
        "orders",
      )
    ).status,
    409,
  );
  const details = await (await request("admin/order?id=" + o.id)).json();
  assert.equal(
    (
      await request(
        "admin/order",
        {
          id: o.id,
          shipment: { ...shipment, status: "dispatched" },
          expectedShipment: details.shipment,
        },
        "orders",
      )
    ).status,
    400,
  );

  assert.equal(details.shipmentEvents.length, 1);
  assert.equal(details.payment, "pending");
  const tracked = await (
    await request("track", { id: o.id, token: v.token }, "customer")
  ).json();
  assert.equal(tracked.shipment.reference, shipment.reference);
  for (const key of ["cost", "costRecorded", "notes", "actor"])
    assert.equal(tracked.shipment[key], undefined);
  await updateOrder(o.id, "shipped", "orders");
  assert.equal(
    (
      await request(
        "admin/order",
        {
          id: o.id,
          shipment: { ...shipment, status: "dispatched" },
          expectedShipment: details.shipment,
        },
        "orders",
      )
    ).status,
    200,
  );
  assert.equal(
    (await query("SELECT payment FROM orders WHERE id=$1", [o.id])).rows[0]
      .payment,
    "pending",
  );
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        status: "delivered",
        payment: "collected",
      })
    ).status,
    400,
  );
  assert.equal(
    (await request("admin/order?id=" + o.id, undefined, "inventory")).status,
    403,
  );
});
test("courier compatibility and disabled live providers cannot fabricate bookings or status", async () => {
  const o = await createOrder(input("restricted"));
  assert.equal(
    (
      await request("admin/order", {
        id: o.id,
        expectedShipment: {},
        shipment: {
          courier: "Steadfast",
          reference: "MANUAL",
          provider: "steadfast",
          cost: 0,
        },
      })
    ).status,
    400,
  );
  for (const provider of ["manual", "steadfast", "pathao"] as const) {
    assert.equal(courierCapabilities[provider].authenticatedBooking, false);
    await assert.rejects(
      () =>
        courierAdapter(provider).book({
          orderId: o.id,
          recipient: {
            name: "Test",
            phone: "01700000000",
            address: "Test address",
          },
          weightGrams: 500,
          codPoisha: 10000,
          idempotencyKey: randomUUID(),
        }),
      /disabled/,
    );
    await assert.rejects(
      () => courierAdapter(provider).track("REF"),
      /disabled/,
    );
  }
});
test("order money overflow is rejected before stock reservation or order insertion", async () => {
  await query(
    "UPDATE products SET price=10000000,cost=10000000,weights='[50000]' WHERE id='huge'",
  );
  await assert.rejects(
    () => createOrder(input("huge", 50, 50000)),
    /money limits/,
  );
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id='huge'")).rows[0]
      .reserved,
    0,
  );
});

test("merchant quotes require explicit rate and destination approval and positive gross weight", () => {
  const approved = shippingSettingsSchema.parse({ ...rates, merchantApproved: true, allowUnlisted: true });
  assert.throws(() => deliveryQuote(rates, "home", 1000, "Dhaka", true), /awaiting merchant approval/);
  assert.throws(() => deliveryQuote({ ...approved, allowUnlisted: undefined }, "home", 1000, "Dhaka", true), /Destination is not supported/);
  for (const grams of [0, -1, NaN, Infinity, 10.5])
    assert.throws(() => deliveryQuote(approved, "home", grams, "Dhaka", true), /Invalid shipping weight/);
  const product = { weights: [500], shipping_weight_grams: 600 };
  assert.equal(shipmentGrams(product, 500, 2, true), 1200);
  for (const invalid of [
    { ...product, shipping_weight_grams: null },
    { ...product, shipping_weight_grams: 499 },
    { ...product, weights: [500, 1000] },
  ]) assert.throws(() => shipmentGrams(invalid, 500, 1, true), /verified shipping weight/);
});

test("checkout uses gross shipment weight while stock and pricing use net weight", async () => {
  await query("UPDATE products SET weights='[500]', shipping_weight_grams=600 WHERE id='item'");
  try {
    const result = await createOrder(input("item", 2));
    assert.equal(result.total, 50000 + 15000 + 2000);
    const { rows: [order] } = await query("SELECT shipping, subtotal FROM orders WHERE id=$1", [result.id]);
    assert.deepEqual(order, { shipping: 17000, subtotal: 50000 });
  } finally {
    await query("UPDATE products SET weights=DEFAULT, shipping_weight_grams=NULL WHERE id='item'");
  }
});

test("approval is recorded only when explicitly included in the current settings update", async () => {
  const { rows: [{ value: original }] } = await query("SELECT value FROM settings WHERE key='shipping'");
  const approved = { ...original, merchantApproved: true };
  const save = (value: unknown, expectedShipping: unknown) =>
    request("admin/settings", { key: "shipping", value, expectedShipping });
  assert.equal((await save(approved, original)).status, 200);
  assert.equal((await save(original, approved)).status, 200);
  const { rows: [{ value }] } = await query("SELECT value FROM settings WHERE key='shipping'");
  assert.equal(value.merchantApproved, undefined);
});
