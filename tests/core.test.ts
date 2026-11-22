import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { lineTotal, shippingFee, phone, canTransition } from "../lib/domain";
import { createOrder, updateOrder, reviewOrder } from "../lib/orders";
import { passwordHash, passwordMatches, passwordHashAsync, passwordMatchesAsync, hash, rateLimit } from "../lib/auth";
import { GET, POST } from "../app/api/[...path]/route";
import { isProductPurchaseEligible } from "../components/storefront-types";
import { getCatalog } from "../lib/catalog";
import sharp from "sharp";
import Page from "../app/[[...path]]/page";
let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-test-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO users(id,email,name,password,role) VALUES('test','fixture-staff@example.test','Fixture staff','unused','orders')");
  await query("INSERT INTO categories VALUES('jaggery','Jaggery','গুড়')");
  await query(
    `INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,weights) VALUES('test','SKU','Test jaggery','গুড়','Test','নমুনা','jaggery',65000,40000,5000,'[500,1000,2000]')`,
  );
  await query(`INSERT INTO settings VALUES('shipping',$1)`, [
    JSON.stringify({
      home: { enabled: true, base: 12000, extra: 2000 },
      hub: { enabled: true, base: 8000, extra: 1500 },
      hubs: ["Test hub"],
    }),
  ]);
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});
function input(quantity = 1, weight = 1000) {
  return {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [{ id: "test", weight, quantity }],
    customer: {
      name: "Test Customer",
      phone: "01700000000",
      division: "Rajshahi",
      district: "Rajshahi",
      address: "Test road, house 4",
    },
    method: "home",
    accepted: true,
  };
}
function request(
  route: string,
  body?: any,
  cookie?: string,
  origin = "http://localhost",
) {
  const req = new Request("http://localhost/api/" + route, {
    method: body ? "POST" : "GET",
    headers: {
      origin,
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return (body ? POST : GET)(req, {
    params: Promise.resolve({ path: route.split("/") }),
  });
}
test("exact half kilogram pricing and integer money", () => {
  assert.equal(lineTotal(65000, 500, 3), 97500);
  assert.throws(() => lineTotal(1, 500, 1));
});
test("weight-based delivery and disabled methods", () => {
  assert.equal(
    shippingFee(
      { home: { enabled: true, base: 12000, extra: 2000 } },
      "home",
      2500,
    ),
    16000,
  );
  assert.throws(() => shippingFee({ hub: { enabled: false } }, "hub", 1000));
});
test("Bangladesh phone normalization and validation", () => {
  assert.equal(phone.parse("+880 1750-960035"), "01750960035");
  assert.equal(phone.safeParse("01212345678").success, false);
});
test("password hashing and comparison", () => {
  const h = passwordHash("a-strong-test-password");
  assert.ok(passwordMatches("a-strong-test-password", h));
  assert.equal(passwordMatches("wrong", h), false);
  assert.notEqual(h, passwordHash("a-strong-test-password"));
});
test("cannot skip order states", () => {
  assert.equal(canTransition("awaiting", "delivered"), false);
  assert.equal(canTransition("ready", "shipped"), true);
});
test("storefront collection availability requires an eligible package", () => {
  const product = { status: "active", stock: 500, weights: [500, 1000] };
  assert.equal(isProductPurchaseEligible(product), true);
  assert.equal(
    isProductPurchaseEligible({ ...product, stock: 400 }),
    false,
  );
  assert.equal(
    isProductPurchaseEligible({ ...product, status: "seasonal" }),
    false,
  );
  assert.equal(isProductPurchaseEligible(product, 1000), false);
});
test("catalogue exposes valid and empty categories without inventing categories", async () => {
  await query("INSERT INTO categories VALUES('empty','Empty','খালি')");
  const catalog = await getCatalog();
  assert.ok(catalog.categories.some((category: any) => category.id === "jaggery"));
  assert.ok(catalog.categories.some((category: any) => category.id === "empty"));
  assert.equal(catalog.categories.some((category: any) => category.id === "unknown"), false);
});
test("page routes validate categories, products, and admin subpaths", async () => {
  const validCategory = await Page({ params: Promise.resolve({ path: ["en", "category", "empty"] }) });
  assert.ok(validCategory);
  await assert.rejects(() =>
    Page({ params: Promise.resolve({ path: ["bn", "category", "unknown"] }) }),
  );
  const validProduct = await Page({ params: Promise.resolve({ path: ["en", "products", "test"] }) });
  assert.ok(validProduct);
  await assert.rejects(() =>
    Page({ params: Promise.resolve({ path: ["en", "products", "unknown"] }) }),
  );
  await assert.rejects(() =>
    Page({ params: Promise.resolve({ path: ["admin", "unknown"] }) }),
  );
});
test("authoritative price; duplicate submission reserves only once", async () => {
  const v = input();
  const a = await createOrder({ ...v, subtotal: 1, total: 1 });
  const b = await createOrder(v);
  assert.equal(a.id, b.id);
  assert.equal(a.total, 77000);
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id='test'")).rows[0]
      .reserved,
    1000,
  );
  await assert.rejects(() =>
    createOrder({ ...v, items: [{ id: "test", weight: 1000, quantity: 2 }] }),
  );
  await updateOrder(a.id, "cancelled", "test");
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id='test'")).rows[0]
      .reserved,
    0,
  );
});
test("concurrent buyers cannot oversell", async () => {
  const r = await Promise.allSettled([
    createOrder(input(3)),
    createOrder(input(3)),
  ]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id='test'")).rows[0]
      .reserved,
    3000,
  );
  for (const x of r)
    if (x.status === "fulfilled")
      await updateOrder(x.value.id, "cancelled", "test");
});
test("duplicate product lines share inventory", async () => {
  const v = input();
  v.items = [
    { id: "test", weight: 2000, quantity: 2 },
    { id: "test", weight: 1000, quantity: 2 },
  ];
  await assert.rejects(() => createOrder(v));
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id='test'")).rows[0]
      .reserved,
    0,
  );
});
test("dispatch consumes stock; returns do not auto-restock; COD remains pending", async () => {
  const o = await createOrder(input());
  for (const s of [
    "confirmed",
    "packing",
    "ready",
    "shipped",
    "delivered",
    "returned",
  ])
    await (s === "confirmed" ? reviewOrder(o.id,{action:"approve",expectedRevision:0,checks:{contactVerified:true,productsReady:true}},"test") : updateOrder(o.id, s, "test"));
  const p = (await query("SELECT * FROM products WHERE id='test'")).rows[0];
  assert.equal(p.stock, 4000);
  assert.equal(p.reserved, 0);
  assert.equal(
    (await query("SELECT payment FROM orders WHERE id=$1", [o.id])).rows[0]
      .payment,
    "pending",
  );
});
test("invalid variants and seasonal stock are blocked", async () => {
  await assert.rejects(() => createOrder(input(1, 750)));
  await query("UPDATE products SET status='seasonal' WHERE id='test'");
  await assert.rejects(() => createOrder(input()));
  await query("UPDATE products SET status='active' WHERE id='test'");
});
test("non-mass package metadata stays draft and cannot bypass weight-priced checkout", async () => {
  const ownerId = randomUUID();
  const ownerToken = randomUUID();
  await query(
    "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5)",
    [
      ownerId,
      `r7ef-owner-${ownerId}@example.test`,
      "R7EF Owner",
      passwordHash("r7ef-owner-password"),
      "owner",
    ],
  );
  await query(
    "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
    [hash(ownerToken), ownerId],
  );
  const cookie = "gram_session=" + ownerToken;
  const volume = {
    id: "r7ef-volume",
    sku: "R7EF-VOLUME",
    en: "Volume draft",
    bn: "ভলিউম খসড়া",
    description_en: "Development-only volume package.",
    description_bn: "শুধু ডেভেলপমেন্টের জন্য ভলিউম প্যাকেজ।",
    category: "jaggery",
    price: 115000,
    cost: 0,
    stock: 0,
    threshold: 0,
    status: "active",
    weights: [5000],
    package_value: 5,
    package_unit: "l",
    shipping_weight_grams: null,
    image: "/mustard-oil.svg",
    featured: false,
    gallery: [],
    min_quantity: 1,
    max_quantity: 50,
    quantity_step: 1,
    delivery_rules: {},
  };
  const rejected = await request("admin/product", volume, cookie);
  assert.equal(rejected.status, 400);
  assert.match((await rejected.json()).error, /Non-mass package pricing/);
  assert.equal(
    (await query("SELECT count(*)::int AS n FROM products WHERE id=$1", [volume.id])).rows[0].n,
    0,
  );

  const draft = await request(
    "admin/product",
    { ...volume, status: "draft" },
    cookie,
  );
  assert.equal(draft.status, 200);
  const saved = (
    await query(
      "SELECT status,package_value,package_unit,shipping_weight_grams FROM products WHERE id=$1",
      [volume.id],
    )
  ).rows[0];
  assert.deepEqual(saved, {
    status: "draft",
    package_value: 5,
    package_unit: "l",
    shipping_weight_grams: null,
  });

  const { package_unit: omitted, ...legacyEdit } = volume;
  assert.equal(omitted, "l");
  const publish = await request("admin/product", legacyEdit, cookie);
  assert.equal(publish.status, 400);
  assert.match((await publish.json()).error, /Non-mass package pricing/);

  await query("UPDATE products SET package_unit='l' WHERE id='test'");
  try {
    await assert.rejects(() => createOrder(input()), /product unavailable/);
  } finally {
    await query("UPDATE products SET package_unit='kg' WHERE id='test'");
  }
});
test("API denies unauthenticated admin access and cross-origin mutations", async () => {
  assert.equal((await request("admin/orders")).status, 403);
  assert.equal(
    (
      await request(
        "auth/login",
        { email: "x@example.com", password: "longpassword" },
        undefined,
        "https://attacker.example",
      )
    ).status,
    403,
  );
});
test("guest tracking requires private token and omits personal data", async () => {
  const v = input();
  const o = await createOrder(v);
  assert.equal(
    (await request("track", { id: o.id, token: "wrong" })).status,
    404,
  );
  const r = await request("track", { id: o.id, token: v.token });
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(b.customer, undefined);
  assert.equal(b.token_hash, undefined);
  await updateOrder(o.id, "cancelled", "test");
});
test("registration, cookie authentication, customer role cannot access admin", async () => {
  const r = await request("auth/register", {
    name: "Test User",
    email: "customer@example.com",
    password: "test-password-long",
  });
  assert.equal(r.status, 200);
  const cookie = r.headers.get("set-cookie")!.split(";")[0];
  assert.ok(r.headers.get("set-cookie")!.includes("HttpOnly"));
  assert.equal(
    (await request("admin/products", undefined, cookie)).status,
    403,
  );
  const me = await (await request("auth/me", undefined, cookie)).json();
  assert.equal(me.user.role, "customer");
  await request("auth/logout", {}, cookie);
  assert.equal(
    (await (await request("auth/me", undefined, cookie)).json()).user,
    null,
  );
});
test("media upload requires admin and rejects HTML/SVG; verified image round-trip", async () => {
  const uid = randomUUID(),
    token = randomUUID();
  await query(
    "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5)",
    [
      uid,
      "owner@example.com",
      "Owner",
      passwordHash("long-owner-password"),
      "owner",
    ],
  );
  await query(
    "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
    [hash(token), uid],
  );
  const cookie = "gram_session=" + token;
  assert.equal(
    (
      await request(
        "admin/media",
        {
          data: Buffer.from("<svg><script>alert(1)</script></svg>").toString(
            "base64",
          ),
        },
        cookie,
      )
    ).status,
    400,
  );
  const png =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  assert.equal((await request("admin/media", { data: png })).status, 403);
  const uploaded = await (
    await request("admin/media", { data: png }, cookie)
  ).json();
  const r = await request(uploaded.url.replace("/api/", ""));
  assert.equal(r.headers.get("content-type"), "image/png");
  const served=Buffer.from(await r.arrayBuffer());
  assert.deepEqual(await sharp(served).raw().toBuffer(),await sharp(Buffer.from(png,"base64")).raw().toBuffer());
  const stored=(await query("SELECT data FROM media WHERE id=$1",[uploaded.url.split("/").at(-1)])).rows[0].data;
  assert.deepEqual(Buffer.from(stored,"base64"),served,"normalized stored bytes round-trip exactly");
});

test('Rajshahi district and outside delivery use independent per-method rates',()=>{
 const rates={home:{enabled:true,base:12000,outsideBase:16000,extra:0},hub:{enabled:true,base:8000,outsideBase:12000,extra:0}};
 assert.equal(shippingFee(rates,'home',1000,'Rajshahi'),12000);
 assert.equal(shippingFee(rates,'home',1000,'Natore'),16000);
 assert.equal(shippingFee(rates,'hub',2000,'রাজশাহী'),8000);
 assert.equal(shippingFee(rates,'hub',2000,'Dhaka'),12000);
});

test("checkout refuses a changed quote without reserving inventory",async()=>{
 const v=input();const before=(await query("SELECT reserved FROM products WHERE id='test'")).rows[0].reserved;
 await assert.rejects(()=>createOrder({...v,expectedTotal:1}),/Price changed/);
 assert.equal((await query("SELECT reserved FROM products WHERE id='test'")).rows[0].reserved,before);
});
test("owner login sees guest order and can confirm it; COD remains pending",async()=>{
 const v=input();const o=await createOrder(v);
 const login=await request("auth/login",{email:"owner@example.com",password:"long-owner-password"});
 assert.equal(login.status,200);const cookie=login.headers.get("set-cookie")!.split(";")[0];
 const orders=await (await request("admin/orders",undefined,cookie)).json();assert.ok(orders.some((r:any)=>r.id===o.id));
 assert.equal((await request("admin/order",{id:o.id,review:{action:"approve",expectedRevision:0,checks:{contactVerified:true,productsReady:true}}},cookie)).status,200);
 const tracked=await(await request("track",{id:o.id,token:v.token})).json();assert.equal(tracked.status,"confirmed");assert.equal(tracked.payment,"pending");
});
test("saved cart is private and only fulfilled purchases may be reviewed",async()=>{
 const login=await request("auth/login",{email:"customer@example.com",password:"test-password-long"});
 const cookie=login.headers.get("set-cookie")!.split(";")[0];
 assert.equal((await request("account/cart",{items:input().items},cookie)).status,200);
 assert.deepEqual(await(await request("account/cart",undefined,cookie)).json(),input().items);
 assert.equal((await request("account/cart")).status,403);
 assert.equal((await request("account/review",{order:"not-owned",product:"test",rating:5,message:"Only real delivered orders"},cookie)).status,403);
});

test("async scrypt supports legacy customer hashes and rejects malformed hashes", async () => {
  const legacy = passwordHash("existing-customer-password");
  assert.equal(await passwordMatchesAsync("existing-customer-password", legacy), true);
  assert.equal(await passwordMatchesAsync("wrong-password", legacy), false);
  const modern = await passwordHashAsync("new-customer-password");
  assert.equal(passwordMatches("new-customer-password", modern), true);
  assert.equal(await passwordMatchesAsync("new-customer-password", modern), true);
  assert.equal(await passwordMatchesAsync("wrong", "malformed"), false);
});

test("atomic signup and logout-all invalidate every customer session", async () => {
  const email = "r6-" + randomUUID() + "@example.com";
  const body = { email, password: "strong-registration-password", name: "R6 Test Customer" };
  const registered = await request("auth/register", body);
  assert.equal(registered.status, 200);
  const token = registered.headers.get("set-cookie")?.match(/gram_session=([^;]+)/)?.[1];
  assert.ok(token);
  const me = await request("auth/me", undefined, "gram_session=" + token);
  assert.equal((await me.json()).user.email, email);
  const login = await request("auth/login", { email, password: body.password });
  assert.equal(login.status, 200);
  const second = login.headers.get("set-cookie")?.match(/gram_session=([^;]+)/)?.[1];
  assert.ok(second);
  assert.equal((await request("auth/register", body)).status, 400);
  const revoked = await request("auth/logout-all", {}, "gram_session=" + token);
  assert.equal(revoked.status, 200);
  for (const session of [token, second]) {
    const after = await request("auth/me", undefined, "gram_session=" + session);
    assert.equal((await after.json()).user, null);
  }
  assert.equal((await request("auth/logout-all", {})).status, 403);
});

test("migration ledger records applied files and detects checksum tampering", async () => {
  const first = (
    await query("SELECT filename, checksum FROM schema_migrations WHERE filename='001_initial.sql'")
  ).rows[0];
  assert.ok(first?.checksum);
  await initialize();
  const count = await query("SELECT count(*)::int AS count FROM schema_migrations");
  const migrationFiles = (await (await import("node:fs/promises")).readdir("migrations")).filter((f) => f.endsWith(".sql"));
  assert.equal(count.rows[0].count, migrationFiles.length);
  await query("UPDATE schema_migrations SET checksum='tampered' WHERE filename='001_initial.sql'");
  try {
    await assert.rejects(() => initialize(), /Migration checksum mismatch: 001_initial.sql/);
  } finally {
    await query("UPDATE schema_migrations SET checksum=$1 WHERE filename='001_initial.sql'", [
      first.checksum,
    ]);
  }
});


test("authentication rate limiter enforces its counter instead of silently bypassing it", async () => {
  const key = "r6-rate-limit-" + randomUUID();
  await rateLimit(key, 2, 900);
  await rateLimit(key, 2, 900);
  await assert.rejects(() => rateLimit(key, 2, 900), /Too many requests/);
  const row = await query("SELECT count FROM rate_limits WHERE key=$1", [hash(key)]);
  assert.equal(row.rows[0].count, 3);
});
