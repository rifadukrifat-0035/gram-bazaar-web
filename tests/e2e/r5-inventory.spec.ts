import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
const origin = "http://127.0.0.1:4173";
async function login(page: any) {
  expect(
    (
      await page.request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: {
          email: "r5b-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
}

test("R5B product rules save, reload and control actual package quantities", async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await login(page);
  const original = (
    await (await page.request.get("/api/admin/products")).json()
  ).find((p: any) => p.id === "patali");
  const product = {
    ...original,
    id: "rules-" + randomUUID(),
    sku: "R5-" + randomUUID(),
    en: "R5 configured product",
    bn: "পরিমাণ নির্ধারিত পণ্য",
  };
  expect(
    (
      await page.request.post("/api/admin/product", {
        headers: { Origin: origin },
        data: product,
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await page
    .getByRole("row")
    .filter({ hasText: product.sku })
    .getByRole("button", { name: "Edit" })
    .click();
  await page
    .getByLabel("Minimum packages per weight", { exact: true })
    .fill("3");
  await page
    .getByLabel("Maximum packages per weight", { exact: true })
    .fill("9");
  await page.getByLabel("Package quantity step", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Save product", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Product editor", exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await page
    .getByRole("row")
    .filter({ hasText: product.sku })
    .getByRole("button", { name: "Edit" })
    .click();
  await expect(page.getByLabel("Minimum packages per weight")).toHaveValue("3");
  await page.goto("/en/products/" + product.id);
  await expect(page.locator(".product-detail .quantity")).toHaveText("3");
  await page
    .getByRole("button", { name: "Increase quantity", exact: true })
    .click();
  await expect(page.locator(".product-detail .quantity")).toHaveText("5");
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page
    .getByRole("button", { name: /^Open shopping bag \d+$/, exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("5");
  await mkdir("/tmp/gram-r5-B", { recursive: true });
  await page.screenshot({
    path: `/tmp/gram-r5-B/${info.project.name}-quantity.png`,
    scale: "css",
    animations: "disabled",
  });
});

test("R5B quarantine and aging workspace records real audited movements and preserves role boundaries", async ({
  page,
}, info) => {
  await login(page);
  const rows = await (await page.request.get("/api/admin/products")).json();
  const original = rows.find((p: any) => p.id === "patali");
  const product = {
    ...original,
    id: "quarantine-" + randomUUID(),
    sku: "R5-" + randomUUID(),
    en: "R5 quarantine product " + randomUUID(),
    bn: "পৃথক রাখা পণ্য",
  };
  expect(
    (
      await page.request.post("/api/admin/product", {
        headers: { Origin: origin },
        data: product,
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  const form = page.getByRole("form", {
    name: "Record inventory adjustment",
    exact: true,
  });
  await form
    .getByRole("combobox", { name: "Product", exact: true })
    .selectOption(product.id);
  await form
    .getByRole("combobox", { name: "Movement reason", exact: true })
    .selectOption("damage_quarantine");
  await form.getByLabel("Weight (kg)", { exact: true }).fill("0.5");
  await form
    .getByLabel("Explanation", { exact: true })
    .fill("Packaging damaged during inspection");
  await form
    .getByRole("button", { name: "Record movement", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Inventory movement recorded" }),
  ).toBeVisible();
  const balances = page.getByRole("region", {
    name: "Inventory balances",
    exact: true,
  });
  await expect(
    balances.getByRole("row").filter({ hasText: product.en }),
  ).toContainText("0.5 kg");
  const stored = (
    await (await page.request.get("/api/admin/products")).json()
  ).find((p: any) => p.id === product.id);
  expect(stored.stock).toBe(product.stock - 500);
  expect(stored.quarantined).toBe(500);
  await page
    .getByRole("combobox", { name: "Filter movements by product", exact: true })
    .selectOption(product.id);
  await expect(
    page.getByRole("region", { name: "Stock movement history", exact: true }),
  ).toContainText("Packaging damaged during inspection");
  await expect(
    page.getByText("Preorders and automatic COD expiry are OFF.", {
      exact: false,
    }),
  ).toBeVisible();
  await mkdir("/tmp/gram-r5-B", { recursive: true });
  await page.screenshot({
    path: `/tmp/gram-r5-B/${info.project.name}-inventory.png`,
    scale: "css",
    animations: "disabled",
  });
  await page.request.post("/api/auth/logout", {
    headers: { Origin: origin },
    data: {},
  });
  await page.request.post("/api/auth/login", {
    headers: { Origin: origin },
    data: {
      email: "e2e-inventory@example.test",
      password: "E2E-staff-password-2026!",
    },
  });
  await page.reload();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await expect(
    page.getByRole("option", {
      name: "Inspected and approved for resale",
      exact: true,
    }),
  ).toHaveCount(0);
  expect(
    (
      await page.request.post("/api/admin/inventory/adjust", {
        headers: { Origin: origin },
        data: {
          key: randomUUID(),
          productId: product.id,
          kind: "resale",
          grams: 500,
          reason: "Inventory staff cannot approve resale",
        },
      })
    ).status(),
  ).toBe(403);
});
