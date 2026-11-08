import { test } from "node:test";
import assert from "node:assert/strict";
import { localizedMetadata } from "../lib/seo";
const site = "https://shop.grambazaar.com";
const catalog = {
  products: [
    {
      id: "patali",
      bn: "পাটালি গুড়",
      en: "Patali jaggery",
      description_bn: "পণ্যের বাংলা তথ্য",
      description_en: "Actual catalogue description",
    },
  ],
  categories: [{ id: "jaggery", bn: "গুড়", en: "Jaggery" }],
};
test("R6E localized public canonical/alternates use configured HTTPS origin without duplicate trailing paths", () => {
  const home = localizedMetadata(["bn"], catalog, site);
  assert.equal(home.alternates?.canonical, site + "/bn");
  assert.equal(home.alternates?.languages.en, site + "/en");
  assert.equal(home.alternates?.languages["x-default"], site + "/en");
  for (const lang of ["bn", "en"]) {
    const metadata = localizedMetadata(
      [lang, "products", "patali"],
      catalog,
      site,
    );
    assert(
      metadata.title.includes(lang === "bn" ? "পাটালি গুড়" : "Patali jaggery"),
    );
    assert.equal(
      metadata.alternates?.canonical,
      site + "/" + lang + "/products/patali",
    );
    assert.equal(
      metadata.description,
      lang === "bn" ? "পণ্যের বাংলা তথ্য" : "Actual catalogue description",
    );
    assert.deepEqual(metadata.robots, { index: false, follow: false });
  }
});
test("R6E private, invalid and unknown resource URLs never emit canonical/alternate links", () => {
  for (const path of [
    ["admin"],
    ["en", "account"],
    ["bn", "checkout"],
    ["en", "tracking"],
    ["bn", "search"],
    ["en", "login"],
    ["en", "wishlist"],
    ["en", "products", "missing"],
    ["en", "products", "patali", "extra"],
    ["unknown"],
  ]) {
    const m = localizedMetadata(path, catalog, site);
    assert.equal(m.alternates, undefined);
    assert.deepEqual(m.robots, { index: false, follow: false });
  }
});
test("R6E origins are never inferred from placeholders, credentials, non-HTTPS or URL paths", () => {
  for (const origin of [
    undefined,
    "https://ci.example.invalid",
    "https://example.com",
    "http://localhost:4173",
    "https://user:password@shop.grambazaar.com",
    "https://shop.grambazaar.com/path",
  ])
    assert.equal(
      localizedMetadata(["en", "shop"], catalog, origin).alternates,
      undefined,
    );
});
test("R6E Bengali descriptions are bounded by grapheme clusters and metadata encodes resource identifiers", () => {
  const row = {
    id: "a?private=value",
    bn: "বাংলা",
    en: "Actual",
    description_bn: "কি".repeat(300),
  };
  const m = localizedMetadata(
    ["bn", "products", row.id],
    { products: [row] },
    site,
  );
  assert.equal(
    Array.from(
      new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(
        m.description,
      ),
    ).length,
    160,
  );
  assert.equal(
    m.alternates?.canonical,
    site + "/bn/products/a%3Fprivate%3Dvalue",
  );
});
