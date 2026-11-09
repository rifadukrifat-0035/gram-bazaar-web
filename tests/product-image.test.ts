import { test } from "node:test";
import assert from "node:assert/strict";
import {
  imageProvenance,
  productImageLabel,
  validImageReference,
} from "../lib/product-image";

test("product provenance recognizes only known local demos and media paths", () => {
  for (const path of [
    "/jaggery.svg",
    "/liquid.svg",
    "/granulated.svg",
    "/chocolate.svg",
    "/mango.svg",
    "/patali-demo.webp",
    "/liquid-demo.webp",
    "/granulated-demo.webp",
    "/chocolate-demo.webp",
    "/mango-demo.webp",
    "/mustard-oil.svg",
  ]) {
    assert.equal(imageProvenance(path + "?v=2#image"), "demo");
  }
  assert.equal(imageProvenance("/api/media/example"), "uploaded");
  for (const path of [
    "/merchant.webp",
    "https://example.test/patali-demo.webp",
    "https://example.test/api/media/id",
    "/new-demo.webp",
    "/api/media/",
    "/api/media/id/other",
  ])
    assert.equal(imageProvenance(path), "content");
  assert.equal(productImageLabel("/api/media/id", "bn"), "আপলোড করা ছবি।");
  assert.equal(productImageLabel("/patali-demo.webp", "en"), "Demo image.");
  assert.equal(productImageLabel("/merchant.webp", "en"), "Content image.");
});

test("preview accepts public paths and credential-free HTTPS only", () => {
  for (const v of [
    "/liquid.svg",
    "/api/media/id",
    "/photos/fruit.webp?v=2",
    "https://example.test/photo",
  ])
    assert.equal(validImageReference(v), true, v);
  for (const v of [
    "",
    "//example.test/a",
    "/\\example.test/a",
    "javascript:alert(1)",
    "data:image/svg+xml,abc",
    "http://example.test/a",
    "https://user:pass@example.test/a",
    " /a",
    "/a\nb",
  ])
    assert.equal(validImageReference(v), false, v);
});
