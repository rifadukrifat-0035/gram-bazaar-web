import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { productSchema } from "../lib/domain";
import {
  assertCurrentWeightPricingSupported,
  supportsCurrentWeightPricing,
} from "../lib/product-package";
import { productImageLabel } from "../lib/product-image";
import { localizedMetadata } from "../lib/seo";
import robots from "../app/robots";

test("R7EF package units are explicit while current commerce stays mass-priced", () => {
  assert.equal(supportsCurrentWeightPricing("kg"), true);
  assert.equal(supportsCurrentWeightPricing("g"), true);
  for (const unit of ["l", "ml", "piece"] as const) {
    assert.equal(supportsCurrentWeightPricing(unit), false);
    assert.throws(
      () => assertCurrentWeightPricingSupported(unit),
      /Non-mass package pricing is not supported for sale yet/,
    );
  }
  const base = {
    id: "package-test",
    sku: "PACKAGE-TEST",
    en: "Package test",
    bn: "প্যাকেজ পরীক্ষা",
    description_en: "",
    description_bn: "",
    category: "jaggery",
    price: 100000,
    cost: 0,
    stock: 0,
    threshold: 0,
    status: "draft" as const,
    weights: [1000],
    package_value: 1,
    package_unit: "kg" as const,
    shipping_weight_grams: null,
    image: "/jaggery.svg",
    featured: false,
  };
  assert.equal(productSchema.safeParse(base).success, true);
  assert.equal(
    productSchema.safeParse({ ...base, package_unit: "litre" }).success,
    false,
  );
});

test("R7EF oil placeholder is labelled as development artwork", () => {
  assert.equal(productImageLabel("/mustard-oil.svg", "en"), "Demo image.");
  assert.equal(productImageLabel("/mustard-oil.svg", "bn"), "নমুনা চিত্র।");
});

test("R7EF customer brand copy no longer presents Rajshahi as exclusive scope", async () => {
  const storefront = await readFile("components/Storefront.tsx", "utf8");
  const seed = await readFile("lib/seed.ts", "utf8");
  for (const stale of [
    "THE RAJSHAHI EDIT",
    "Rooted in Rajshahi",
    "From Rajshahi",
    "Rajshahi-based seasonal",
    "রাজশাহীভিত্তিক",
  ]) {
    assert.equal(storefront.includes(stale) || seed.includes(stale), false, stale);
  }
  assert.match(storefront, /THE BENGAL EDIT/);
  assert.match(seed, /serving customers in Bangladesh/);
});

test("R7EF English-first language switch preserves the current storefront slug", async () => {
  const page = await readFile("app/[[...path]]/page.tsx", "utf8");
  const header = await readFile(
    "components/storefront/StorefrontHeader.tsx",
    "utf8",
  );
  assert.match(page, /redirect\("\/en"\)/);
  assert.ok(header.includes('href={"/" + (bn ? "en" : "bn") + (slug ? "/" + slug : "")}'));
  assert.ok(header.includes('{bn ? "EN" : "বাংলা"}'));
});

test("R7EF product detail and checkout keep Bengali presentation localized", async () => {
  const product = await readFile("components/Product.tsx", "utf8");
  const storefront = await readFile("components/Storefront.tsx", "utf8");
  const checkout = await readFile("components/Checkout.tsx", "utf8");
  assert.match(product, /categories\.find/);
  assert.ok(storefront.includes("categories={data.categories}"));
  for (const label of ["বরিশাল", "চট্টগ্রাম", "ঢাকা", "রাজশাহী", "সিলেট"])
    assert.ok(checkout.includes(label), label);
  assert.match(checkout, /value=\{value\}/);
  assert.match(checkout, /t\(bnLabel, value\)/);
});

test("R7EF SEO keeps English x-default and development indexing closed", () => {
  const site = "https://shop.grambazaar.com";
  const en = localizedMetadata(["en", "shop"], null, site);
  const bn = localizedMetadata(["bn", "shop"], null, site);
  assert.equal(en.alternates?.canonical, site + "/en/shop");
  assert.equal(bn.alternates?.canonical, site + "/bn/shop");
  assert.equal(en.alternates?.languages["x-default"], site + "/en/shop");
  assert.deepEqual(en.robots, { index: false, follow: false });
  assert.deepEqual(robots(), { rules: { userAgent: "*", disallow: "/" } });
});
