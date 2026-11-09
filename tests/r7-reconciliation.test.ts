import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { seedDemo } from "../lib/seed";
import { productSchema } from "../lib/domain";
import { localizedMetadata } from "../lib/seo";

async function migrate(db: PGlite) {
  for (const file of (await readdir("migrations"))
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    await db.exec(await readFile("migrations/" + file, "utf8"));
  }
}

test("R7 reconciliation keeps the five-litre oil fixture truthful and non-orderable", async () => {
  const db = new PGlite();
  try {
    await migrate(db);
    await seedDemo(db as any);
    const row = (
      await db.query<any>(
        "SELECT en,bn,price,stock,status,weights,package_value,package_unit,shipping_weight_grams,featured FROM products WHERE id='mustard-oil'",
      )
    ).rows[0];
    assert.equal(row.en, "Mustard Oil — Draft");
    assert.equal(row.bn, "সরিষার তেল — খসড়া");
    assert.equal(row.price, 115000);
    assert.equal(row.stock, 0);
    assert.equal(row.status, "draft");
    assert.deepEqual(row.weights, [5000]);
    assert.equal(row.package_value, 5);
    assert.equal(row.package_unit, "l");
    assert.equal(row.shipping_weight_grams, null);
    assert.equal(row.featured, false);
    assert.equal(
      (
        await db.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM products WHERE id='mustard-oil' AND status NOT IN ('draft','discontinued')",
        )
      ).rows[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});

test("R7 package schema represents an explicitly unknown shipping weight", () => {
  const value = productSchema.parse({
    id: "volume-draft",
    sku: "GB-VOLUME-DRAFT",
    en: "Volume draft",
    bn: "ভলিউম খসড়া",
    description_en: "",
    description_bn: "",
    category: "oil",
    price: 115000,
    cost: 0,
    stock: 0,
    threshold: 0,
    status: "draft",
    weights: [5000],
    package_value: 5,
    package_unit: "l",
    shipping_weight_grams: null,
    image: "/mustard-oil.svg",
    featured: false,
  });
  assert.equal(value.shipping_weight_grams, null);
});

test("R7 client courier capability split does not pull server dispatch modules into ShipmentEditor", async () => {
  const editor = await readFile("components/admin/ShipmentEditor.tsx", "utf8");
  const capabilities = await readFile("lib/courier-capabilities.ts", "utf8");
  const couriers = await readFile("lib/couriers.ts", "utf8");
  assert.match(editor, /@\/lib\/courier-capabilities/);
  assert.doesNotMatch(
    capabilities,
    /node:|courier-dispatch|courier-adapter|\.\/db/,
  );
  assert.doesNotMatch(
    couriers,
    /export \* from ".\/courier-(?:dispatch|adapter)"/,
  );
});

test("R7 reconciliation keeps English root default and the R7D tracking implementation", async () => {
  const page = await readFile("app/[[...path]]/page.tsx", "utf8");
  const tracking = await readFile("lib/tracking.ts", "utf8");
  assert.match(page, /redirect\("\/en"\)/);
  assert.match(tracking, /timeline|tracking/i);
  assert.equal(
    localizedMetadata(["en"]).description,
    "Browse Gram Bazaar’s bilingual seasonal collection.",
  );
});
