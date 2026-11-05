import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
const origin = "http://127.0.0.1:4173";
const password = "R5-customer-password-2026!";
async function register(page: any, email: string, name = "R5 customer") {
  await page.goto("/en/register");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Welcome, " + name, exact: true }),
  ).toBeVisible();
}
async function snapshot(page: any) {
  return (await page.request.get("/api/account/cart?versioned=1")).json();
}

test("R5A guest merge, repeated login, two tabs and account switching preserve private bags", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await page.goto("/en/products/patali");
  await page
    .getByRole("button", { name: "Increase quantity", exact: true })
    .click();
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  const email = "r5-a-" + randomUUID() + "@example.test";
  await register(page, email);
  await expect
    .poll(async () => (await snapshot(page)).items[0]?.quantity)
    .toBe(2);
  await page.goto("/en/cart");
  await expect(
    page.getByRole("button", { name: "Open shopping bag" }),
  ).toContainText("2");
  const second = await context.newPage();
  await second.goto("/en/cart");
  await expect(
    second.getByRole("button", { name: "Open shopping bag" }),
  ).toContainText("2");
  await second.getByRole("button", { name: "Increase", exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).items[0]?.quantity)
    .toBe(3);
  const reload = page.getByRole("button", {
    name: "Reload saved bag (discard local edits)",
    exact: true,
  });
  await expect(reload).toBeVisible();
  await reload.click();
  await expect(
    page.getByRole("button", { name: "Open shopping bag" }),
  ).toContainText("3");
  await page.goto("/en/account");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Open shopping bag" }),
  ).toContainText("0");
  await expect(
    second.getByRole("button", { name: "Open shopping bag" }),
  ).toContainText("0");
  await page.goto("/en/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, R5 customer", exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => (await snapshot(page)).items[0]?.quantity)
    .toBe(3);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await register(
    page,
    "r5-b-" + randomUUID() + "@example.test",
    "Second customer",
  );
  await expect.poll(async () => (await snapshot(page)).items.length).toBe(0);
  await expect(
    second.getByRole("button", { name: "Open shopping bag" }),
  ).toContainText("0");
  await second.close();
});

test("R5A legacy addresses edit, manual checkout input and bilingual reorder work with real orders", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await register(page, "r5-reorder-" + randomUUID() + "@example.test");
  await page
    .getByPlaceholder("New address")
    .fill("Legacy text address, Rajshahi");
  await page.getByRole("button", { name: "Save address", exact: true }).click();
  await expect(
    page.getByText("Legacy text address, Rajshahi", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit address", exact: true }).click();
  await page
    .getByLabel("Address", { exact: true })
    .fill("Edited text address, Rajshahi");
  await page
    .getByRole("button", { name: "Save address changes", exact: true })
    .click();
  await expect(
    page.getByText("Edited text address, Rajshahi", { exact: true }),
  ).toBeVisible();
  await page.goto("/en/products/patali");
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page.goto("/en/checkout");
  await page
    .getByLabel("Use a saved address")
    .selectOption({ label: "Edited text address, Rajshahi" });
  await page
    .getByLabel("House, street & neighbourhood")
    .fill("Manual house and street, Rajshahi");
  await expect(page.getByLabel("Use a saved address")).toHaveValue("");
  await page.getByLabel("Full name", { exact: true }).fill("R5 customer");
  await page.getByLabel("Mobile number", { exact: true }).fill("01700000000");
  await page.getByLabel("District", { exact: true }).fill("Rajshahi");
  await page.getByLabel("Upazila / thana").fill("Boalia");
  await page.getByRole("checkbox").check();
  await expect(
    page.getByRole("button", { name: "Place test order" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Place test order" }).click();
  await expect(
    page.getByRole("heading", { name: "Thank you!", exact: true }),
  ).toBeVisible();
  await expect.poll(async () => (await snapshot(page)).items.length).toBe(0);
  await page.goto("/bn/account");
  const order = page.locator("details.panel").first();
  await order.locator("summary").click();
  await order.getByRole("button", { name: "আবার কিনুন", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "বর্তমান দাম অনুযায়ী" }),
  ).toBeVisible();
  await page.goto("/bn/cart");
  await expect(
    page.getByRole("heading", { name: "পাটালি খেজুরের গুড়", exact: true }),
  ).toBeVisible();
  await mkdir("/tmp/gram-r5-A", { recursive: true });
  await page.screenshot({
    path: `/tmp/gram-r5-A/${info.project.name}-bilingual-reorder.png`,
    fullPage: true,
    scale: "css",
    animations: "disabled",
  });
});

test("R5A real price and package changes require review without replacing the saved reference", async ({
  page,
  playwright,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const admin = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
  });
  expect(
    (
      await admin.post("/api/auth/login", {
        data: {
          email: "r5a-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
  const original = (await (await admin.get("/api/admin/products")).json()).find(
    (p: any) => p.id === "patali",
  );
  const product = {
    ...original,
    id: "r5-price-" + randomUUID(),
    sku: "R5-" + randomUUID(),
    en: "R5 review product",
    bn: "দাম যাচাইয়ের পণ্য",
  };
  expect(
    (await admin.post("/api/admin/product", { data: product })).ok(),
  ).toBeTruthy();
  await page.goto("/en/products/" + product.id);
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  expect(
    (
      await admin.post("/api/admin/product", {
        data: { ...product, price: product.price + 10000 },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/en/cart");
  await expect(
    page.getByText("The price changed. Review and accept the current price.", {
      exact: false,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Accept current prices", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Bag changes", exact: true }),
  ).toHaveCount(0);
  expect(
    (
      await admin.post("/api/admin/product", {
        data: { ...product, weights: [2000] },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/en/checkout");
  await expect(
    page.getByRole("button", { name: "Place test order", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText(
      "This package weight is no longer offered. Choose another weight.",
      { exact: false },
    ),
  ).toBeVisible();
  await mkdir("/tmp/gram-r5-A", { recursive: true });
  await page.screenshot({
    path: `/tmp/gram-r5-A/${info.project.name}-cart-reconciliation.png`,
    scale: "css",
    animations: "disabled",
  });
  await admin.dispose();
});

test("R5A native suggestions, category-related links and local recently viewed history", async ({
  page,
}) => {
  await page.goto("/en/products/patali");
  await expect(
    page.getByRole("heading", {
      name: "From the same collection",
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/bn/shop");
  const recent = page.getByRole("region", {
    name: "সম্প্রতি দেখা পণ্য",
    exact: true,
  });
  await expect(
    recent.getByRole("link", { name: "পাটালি খেজুরের গুড় →", exact: true }),
  ).toBeVisible();
  const search = page.getByRole("combobox", {
    name: "পণ্য খুঁজুন",
    exact: true,
  });
  await search.fill("পাটালি");
  await expect(
    page.locator("#catalogue-suggestions option").first(),
  ).toHaveAttribute("value", "পাটালি খেজুরের গুড়");
  await recent
    .getByRole("button", { name: "দেখার ইতিহাস মুছুন", exact: true })
    .click();
  await expect(recent).toHaveCount(0);
  await page.reload();
  await expect(recent).toHaveCount(0);
});
