import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import {
  readCart,
  writeCart,
  reorderDraft,
  CartConflictError,
} from "../lib/cart";
import { cartIssues, mergeCarts } from "../lib/cart-domain";
import { createOrder } from "../lib/orders";
import { GET, POST } from "../../frontend/app/api/[...path]/route";
let directory: string;
before(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "gram-r5-shopping-"));
  process.env.DATA_DIR = directory;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('jaggery','Jaggery','গুড়')");
  for (const id of ["one", "two"])
    await query(
      "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,weights) VALUES($1,$1,$1,'গুড়','Test','নমুনা','jaggery',50000,30000,50000,'[500,1000]')",
      [id],
    );
  for (const id of ["a", "b"]) {
    await query(
      "INSERT INTO users(id,email,name,password) VALUES($1,$2,$1,'unused')",
      [id, id + "@example.test"],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash("r5-" + id), id],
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
const item = { id: "one", weight: 500, quantity: 1, seenPrice: 50000 };
async function request(route: string, data?: unknown, actor = "a") {
  const request = new Request("http://localhost/api/" + route, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      Origin: "http://localhost",
      "Content-Type": "application/json",
      Cookie: "gram_session=r5-" + actor,
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  return (data === undefined ? GET : POST)(request, {
    params: Promise.resolve({ path: route.split("?")[0].split("/") }),
  });
}
test("max merge is deterministic, bounded and idempotent across repeat logins", () => {
  const guest = [item, { ...item, quantity: 3 }],
    server = [{ ...item, quantity: 2 }];
  const first = mergeCarts(server, guest);
  assert.equal(first.length, 1);
  assert.equal(first[0].quantity, 3);
  assert.deepEqual(mergeCarts(first, guest), first);
  assert.throws(() =>
    mergeCarts(
      Array.from({ length: 31 }, (_, i) => ({ ...item, id: "p" + i })),
    ),
  );
});
test("versioned cart writes reject concurrent replacement and stale account identity", async () => {
  const initial = await readCart("a");
  const results = await Promise.allSettled([
    writeCart("a", [item], initial.revision),
    writeCart("a", [{ ...item, quantity: 2 }], initial.revision),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    results.filter(
      (r) => r.status === "rejected" && r.reason instanceof CartConflictError,
    ).length,
    1,
  );
  const current = await readCart("a");
  assert.equal(
    (
      await request("account/cart", {
        items: [],
        expectedRevision: initial.revision,
        accountId: "a",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "account/cart",
        { items: [], expectedRevision: current.revision, accountId: "a" },
        "b",
      )
    ).status,
    403,
  );
  assert.deepEqual((await readCart("b")).items, []);
  // A legacy write adds/max-merges but cannot discard concurrent saved packages.
  await writeCart("a", [{ ...item, id: "two" }]);
  assert.equal((await readCart("a")).items.length, 2);
});
test("cart review reports missing items, changed prices, invalid weights and aggregated stock", () => {
  const products = [
    {
      id: "one",
      status: "active",
      stock: 1200,
      price: 60000,
      weights: [500, 1000],
    },
  ];
  const issues = cartIssues(
    [
      item,
      { ...item, weight: 1000 },
      { ...item, weight: 750 },
      { ...item, id: "removed" },
    ],
    products,
  );
  for (const code of ["missing", "price", "weight", "stock"])
    assert.ok(issues.some((i) => i.code === code));
});
test("reorder uses current catalogue and ownership without creating or reserving orders", async () => {
  const input = {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [item],
    customer: {
      name: "R5 customer",
      phone: "01700000000",
      division: "Rajshahi",
      district: "Rajshahi",
      address: "Disposable test address",
    },
    method: "home",
    accepted: true,
  };
  const placed = await createOrder(input, "a");
  const before = (await query("SELECT reserved FROM products WHERE id='one'"))
    .rows[0].reserved;
  await query("UPDATE products SET price=65000 WHERE id='one'");
  const draft = await reorderDraft("a", placed.id);
  assert.equal(draft.items[0].seenPrice, 65000);
  await assert.rejects(() => reorderDraft("b", placed.id), /Order not found/);
  await assert.rejects(
    () => createOrder(input, "b"),
    /Submission key already used/,
  );
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id='one'")).rows[0]
      .reserved,
    before,
  );
  await query("UPDATE products SET status='seasonal' WHERE id='one'");
  assert.equal((await reorderDraft("a", placed.id)).items.length, 0);
  await query("UPDATE products SET status='active',price=50000 WHERE id='one'");
});
test("checkout removes purchased saved packages once while preserving other saved items", async () => {
  const cart = await readCart("a");
  await writeCart("a", [item, { ...item, id: "two" }], cart.revision);
  const input = {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [item],
    customer: {
      name: "R5 customer",
      phone: "01700000000",
      division: "Rajshahi",
      district: "Rajshahi",
      address: "Disposable test address",
    },
    method: "home",
    accepted: true,
  };
  const order = await createOrder(input, "a");
  const remaining = await readCart("a");
  assert.deepEqual(
    remaining.items.map((i) => i.id),
    ["two"],
  );
  assert.deepEqual(await createOrder(input, "a"), order);
  assert.equal((await readCart("a")).revision, remaining.revision);
});
test("legacy saved addresses survive editing and cannot be written into another account", async () => {
  const addresses = ["Legacy street, Rajshahi"];
  assert.equal((await request("account", { addresses })).status, 200);
  assert.deepEqual(
    (await (await request("account")).json()).user.addresses,
    addresses,
  );
  assert.equal(
    (
      await request(
        "account",
        { accountId: "a", addresses: ["Wrong account"] },
        "b",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request("account", {
        accountId: "a",
        addresses: ["Edited legacy street"],
      })
    ).status,
    200,
  );
  assert.deepEqual((await (await request("account")).json()).user.addresses, [
    "Edited legacy street",
  ]);
});

test("first authenticated checkout fences delayed cart creation", async () => {
  const input = {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [item],
    customer: {
      name: "R5 customer",
      phone: "01700000000",
      division: "Rajshahi",
      district: "Rajshahi",
      address: "Disposable test address",
    },
    method: "home",
    accepted: true,
  };
  await createOrder(input, "b");
  await assert.rejects(() => writeCart("b", [item], 0), CartConflictError);
  assert.deepEqual((await readCart("b")).items, []);
});
