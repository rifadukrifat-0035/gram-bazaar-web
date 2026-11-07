import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const origin = "http://127.0.0.1:4173";
const owner = { email: "e2e-owner@example.test", password: "E2E-owner-password-2026!" };

test("R6 isolated login returns HTTP 200 and allows owner-only catalogue access", async ({ request }) => {
  const result = await request.post("/api/auth/login", {
    headers: { Origin: origin },
    data: owner,
  });
  expect(result.status(), await result.text()).toBe(200);
  const products = await request.get("/api/admin/products");
  expect(products.status(), await products.text()).toBe(200);
  expect(Array.isArray(await products.json())).toBe(true);
});

test("R6 isolated registration, logout and login have explicit statuses", async ({ request }) => {
  const email = "r6-e2e-" + randomUUID() + "@example.test";
  const password = "R6-safe-registration-password!";
  const created = await request.post("/api/auth/register", {
    headers: { Origin: origin },
    data: { email, password, name: "R6 Browser Regression" },
  });
  expect(created.status(), await created.text()).toBe(200);
  const current = await request.get("/api/auth/me");
  expect(current.status()).toBe(200);
  expect((await current.json()).user.email).toBe(email);
  const loggedOut = await request.post("/api/auth/logout", {
    headers: { Origin: origin },
    data: {},
  });
  expect(loggedOut.status(), await loggedOut.text()).toBe(200);
  const loggedIn = await request.post("/api/auth/login", {
    headers: { Origin: origin },
    data: { email, password },
  });
  expect(loggedIn.status(), await loggedIn.text()).toBe(200);
});

test("R6 isolated server refuses forged and malformed HTTP origins", async ({ request }) => {
  for (const forged of [
    "http://localhost:4173",
    "http://127.0.0.1:4174",
    "http://127.0.0.1:4173?bypass=1",
    "http://127.0.0.1:4173/evil",
    "https://attacker.example",
  ]) {
    const response = await request.post("/api/auth/login", {
      headers: { Origin: forged },
      data: owner,
    });
    expect(response.status(), forged + ": " + await response.text()).toBe(403);
  }
});

test("R6E resource URLs reject surplus path segments instead of showing duplicate details", async ({ request }) => {
  const valid = await request.get("/en/products/patali");
  expect(valid.status()).toBe(200);
  for (const url of [
    "/en/products/patali/extra",
    "/bn/products/patali/extra",
    "/en/category/jaggery/extra",
    "/bn/category/jaggery/extra",
  ]) {
    const response = await request.get(url);
    expect(response.status(), url).toBe(404);
  }
});
