import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { initialize, database, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { gallerySchema, galleryError } from "../lib/gallery";
import { GET, POST } from "../../frontend/app/api/[...path]/route";
const item = {
  url: "/liquid.svg",
  alt_bn: "তরল গুড়ের বাটি",
  alt_en: "A bowl of liquid jaggery",
};
let dir: string;
const product = {
  id: "gallery-test",
  sku: "GALLERY",
  en: "Gallery product",
  bn: "গ্যালারি পণ্য",
  description_en: "Test",
  description_bn: "পরীক্ষা",
  category: "test",
  price: 50000,
  cost: 30000,
  stock: 10000,
  stock_reason: "Gallery test stock adjustment",
  threshold: 1000,
  status: "active",
  weights: [500, 1000],
  image: "/patali-demo.webp",
  featured: false,
};
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-gallery-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  const db = await database();
  await db.exec(await readFile("backend/migrations/001_initial.sql", "utf8"));
  await query("INSERT INTO categories VALUES('test','Test','পরীক্ষা')");
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,stock,image) VALUES('legacy','LEGACY','Legacy','পুরোনো','Test','পরীক্ষা','test',100,2000,'/liquid.svg')",
  );
  await initialize();
  for (const role of ["owner", "admin", "inventory", "orders", "customer"]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$1,'not-used',$1)",
      [role, role + "@example.test"],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(role), role],
    );
  }
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});
function request(route: string, role?: string, body?: unknown) {
  return (body === undefined ? GET : POST)(
    new Request("http://localhost/api/" + route, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        origin: "http://localhost",
        "content-type": "application/json",
        ...(role ? { cookie: "gram_session=" + role } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ path: route.split("/") }) },
  );
}
const saved = async () =>
  (await query("SELECT * FROM products WHERE id=$1", [product.id])).rows[0];
test("additive gallery migration preserves legacy products and is repeatable", async () => {
  let p = (await query("SELECT * FROM products WHERE id='legacy'")).rows[0];
  assert.deepEqual(p.gallery, []);
  assert.equal(p.image, "/liquid.svg");
  assert.equal(p.stock, 2000);
  await initialize();
  p = (await query("SELECT * FROM products WHERE id='legacy'")).rows[0];
  assert.deepEqual(p.gallery, []);
  assert.equal(p.image, "/liquid.svg");
});
test("all migrations work on a fresh disposable PGlite database", async () => {
  const db = new PGlite();
  try {
    for (const file of (await readdir("backend/migrations"))
      .filter((f) => f.endsWith(".sql"))
      .sort())
      await db.exec(await readFile(path.join("backend/migrations", file), "utf8"));
    const r = await db.query(
      "SELECT column_default,is_nullable FROM information_schema.columns WHERE table_name='products' AND column_name='gallery'",
    );
    assert.equal(r.rows.length, 1);
    assert.equal((r.rows[0] as any).is_nullable, "NO");
  } finally {
    await db.close();
  }
});
test("gallery validates count, duplicates, translated alt text and safe supported URLs", () => {
  assert.ok(gallerySchema.safeParse([item]).success);
  assert.ok(
    !gallerySchema.safeParse(
      Array.from({ length: 9 }, (_, i) => ({
        ...item,
        url: `/image-${i}.webp`,
      })),
    ).success,
  );
  assert.ok(
    galleryError([item, { ...item, url: item.url + "#other" }], product.image),
  );
  assert.ok(galleryError([{ ...item, url: product.image }], product.image));
  for (const url of [
    "javascript:alert(1)",
    "data:image/png;base64,a",
    "//example.test/a",
    "https://user:pass@example.test/a",
    "/api/media/id",
    "/api/media/",
    "/api/admin/products",
    "/photos/../api/admin/products",
    "/%61pi/admin/products",
    "/%2f%2fexample.test/photo",
    "/\\example.test/a",
  ]) {
    assert.ok(!gallerySchema.safeParse([{ ...item, url }]).success, url);
  }
  for (const alt of ["", "xx", "a".repeat(251)])
    assert.ok(!gallerySchema.safeParse([{ ...item, alt_bn: alt }]).success);
});
test("owner/admin gallery writes preserve ordered entries and public compatibility", async () => {
  for (const role of ["owner", "admin"]) {
    const gallery = [
      item,
      {
        ...item,
        url: "https://example.test/image.webp",
        alt_en: "Jaggery viewed from above",
      },
    ];
    assert.equal(
      (await request("admin/product", role, { ...product, gallery })).status,
      200,
    );
    assert.deepEqual((await saved()).gallery, gallery);
    const catalog = await (await request("catalog")).json();
    assert.deepEqual(
      catalog.products.find((p: any) => p.id === product.id).gallery,
      gallery,
    );
    assert.deepEqual(
      catalog.products.find((p: any) => p.id === "legacy").gallery,
      [],
    );
  }
});
test("omitted gallery preserves associations on old-client and inventory updates", async () => {
  const gallery = (await saved()).gallery;
  assert.equal(
    (await request("admin/product", "owner", { ...product, stock: 11000 }))
      .status,
    200,
  );
  assert.deepEqual((await saved()).gallery, gallery);
  const { cost: _privateCost, ...inventoryProduct } = product;
  assert.equal(
    (
      await request("admin/product", "inventory", {
        ...inventoryProduct,
        stock: 12000,
      })
    ).status,
    200,
  );
  assert.deepEqual((await saved()).gallery, gallery);
  assert.equal((await saved()).stock, 12000);
  for (const role of ["inventory", "orders", "customer", undefined])
    assert.equal(
      (await request("admin/product", role, { ...product, gallery: [] }))
        .status,
      403,
    );
  assert.deepEqual((await saved()).gallery, gallery);
});
test("invalid gallery and primary duplicates cannot partially update products", async () => {
  const previous = await saved();
  for (const gallery of [
    [item, item],
    [{ ...item, url: "javascript:alert(1)" }],
    [{ ...item, alt_en: "" }],
  ]) {
    assert.equal(
      (
        await request("admin/product", "owner", {
          ...product,
          stock: 30000,
          gallery,
        })
      ).status,
      400,
    );
    assert.deepEqual(await saved(), previous);
  }
  assert.equal(
    (await request("admin/product", "owner", { ...product, image: item.url }))
      .status,
    400,
  );
  assert.deepEqual(await saved(), previous);
});
test("explicit clear removes only gallery associations and retains media and primary", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  await query(
    "INSERT INTO media(id,mime,data) VALUES($1,'image/png','aGVsbG8=')",
    [id],
  );
  assert.equal(
    (
      await request("admin/product", "owner", {
        ...product,
        gallery: [{ ...item, url: "/api/media/" + id }],
      })
    ).status,
    200,
  );
  assert.equal(
    (await request("admin/product", "owner", { ...product, gallery: [] }))
      .status,
    200,
  );
  const p = await saved();
  assert.deepEqual(p.gallery, []);
  assert.equal(p.image, product.image);
  assert.equal(
    (await query("SELECT id FROM media WHERE id=$1", [id])).rows.length,
    1,
  );
});
