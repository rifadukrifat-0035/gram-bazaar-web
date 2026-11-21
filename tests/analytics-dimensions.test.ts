import { test } from "node:test";
import assert from "node:assert/strict";
import { analyticsPathGroup, analyticsSourceGroup } from "../lib/analytics-dimensions";

test("known public routes retain only coarse fixed analytics groups", () => {
  assert.equal(analyticsPathGroup("/"), "/");
  assert.equal(analyticsPathGroup("/bn"), "/");
  assert.equal(analyticsPathGroup("/en/products"), "/products");
  assert.equal(analyticsPathGroup("/bn/products/patali"), "/products/detail");
  assert.equal(analyticsPathGroup("/en/products/customer-specific-slug"), "/products/detail");
  assert.equal(analyticsPathGroup("/bn/cart"), "/cart");
  assert.equal(analyticsPathGroup("/en/checkout"), "/checkout");
  assert.equal(analyticsPathGroup("/en/account/private"), "/account");
  assert.equal(analyticsPathGroup("/bn/orders/PRIVATE-ORDER-ID"), "/orders");
  assert.equal(analyticsPathGroup("/track/PRIVATE-TOKEN"), "/tracking");
});

test("unknown URLs, query fragments and user-provided paths never reach storage", () => {
  for (const value of [
    "/en/products/private?phone=01700000000",
    "/orders/PRIVATE#tracking",
    "https://example.com/products/private",
    "//evil.example/private",
    "/en/../../admin",
    "/en/products/%3Fphone%3D01700000000?x=1",
    "/en/not-a-supported-route/secret",
    "/en/products/slug\\secret",
  ]) {
    const group = analyticsPathGroup(value);
    assert.equal(group, "/other", value);
  }
  assert.equal(analyticsPathGroup("/bn/products/%2Fsecret"), "/products/detail");
  assert.equal(analyticsPathGroup("/bn/products/secret"), "/products/detail");
});

test("source attribution stores only a finite set of anonymous labels", () => {
  assert.equal(analyticsSourceGroup("direct"), "direct");
  assert.equal(analyticsSourceGroup("internal"), "internal");
  assert.equal(analyticsSourceGroup("www.google.com"), "search");
  assert.equal(analyticsSourceGroup("l.facebook.com"), "social");
  assert.equal(analyticsSourceGroup("youtube.com"), "social");
  assert.equal(analyticsSourceGroup("unknown-store.example"), "referral");
  for (const value of [
    "https://example.com/path?secret=phone",
    "someone@example.com",
    "user entered source",
    "example.com/private",
    "unknown",
    "",
  ]) assert.equal(analyticsSourceGroup(value), "referral", value);
});

test("browser and server projections are idempotent", () => {
  for (const path of [
    "/", "/products", "/products/detail", "/cart", "/checkout",
    "/account", "/orders", "/tracking", "/other",
  ]) assert.equal(analyticsPathGroup(analyticsPathGroup(path)), path);
  for (const source of ["direct", "internal", "search", "social", "referral"])
    assert.equal(analyticsSourceGroup(analyticsSourceGroup(source)), source);
});
