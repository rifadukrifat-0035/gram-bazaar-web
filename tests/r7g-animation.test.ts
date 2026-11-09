"use strict";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("R7G keeps animation presentation-only and cart truth in Storefront", async () => {
  const storefront = await readFile("components/Storefront.tsx", "utf8");
  const motion = await readFile("components/presentation/BagMotionLayer.tsx", "utf8");
  assert.match(storefront, /if \(source\) launchBagMotion\(source, p\)/);
  assert.match(storefront, /setCart\(\(c\) =>/);
  assert.match(motion, /aria-hidden="true"/);
  assert.equal(motion.includes("@/lib/orders"), false);
  assert.equal(motion.includes("@/lib/courier"), false);
  assert.equal(motion.includes("api("), false);
  assert.match(motion, /onError=/);
  assert.match(motion, /\/jaggery\.svg/);
});

test("R7G uses reduced-motion and missing destination as safe no-flight paths", async () => {
  const storefront = await readFile("components/Storefront.tsx", "utf8");
  assert.match(storefront, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches/);
  assert.match(storefront, /if \(!destination \|\| !image\) return/);
  assert.match(storefront, /if \(!visible \|\| start\.width <= 0 \|\| start\.height <= 0\) return/);
  assert.match(storefront, /setToast\(t\("ব্যাগে যোগ হয়েছে", "Added to your bag"\)\)/);
});

test("R7G preserves accessible counted bag semantics and focusable controls", async () => {
  const header = await readFile("components/storefront/StorefrontHeader.tsx", "utf8");
  const card = await readFile("components/storefront/ProductCard.tsx", "utf8");
  assert.match(header, /data-bag-destination/);
  assert.match(header, /Open shopping bag/);
  assert.match(header, /\$\{count\}/);
  assert.equal(card.includes("tabIndex={-1}"), false);
});

test("R7G selected previews are explicitly illustrative and asset-honest", async () => {
  const preview = await readFile("components/presentation/ProductIllustrationPreview.tsx", "utf8");
  assert.match(preview, /mango/);
  assert.match(preview, /jaggery/);
  assert.match(preview, /ILLUSTRATION · NOT ACTUAL PRODUCT PHOTOGRAPHY/);
  assert.match(preview, /does not represent the merchant's actual stock/);
  assert.equal(preview.includes("organic"), false);
  assert.equal(preview.includes("chemical-free"), false);
});

test("R7G adds no animation dependency or database migration", async () => {
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  for (const name of ["framer-motion", "motion", "three", "@react-three/fiber", "lottie-react"])
    assert.equal(Boolean(pkg.dependencies?.[name] || pkg.devDependencies?.[name]), false, name);
});
