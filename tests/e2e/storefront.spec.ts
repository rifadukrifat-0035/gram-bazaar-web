import { test, expect } from "@playwright/test";
// Use a disposable, freshly seeded demo database.
// Run locally against a disposable seeded database.
test("English storefront, weight selection and cart survive language switch", async ({
  page,
}) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "A little sweetness.",
  );
  await page.getByRole("button", { name: "No thanks", exact: true }).click();
  await page
    .getByRole("link", { name: "Patali date palm jaggery", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "1 kg", exact: true }).click();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page.getByRole("link", { name: "বাংলা", exact: true }).click();
  await page.getByRole("button", { name: "Open shopping bag" }).click();
  await expect(page.getByRole("dialog")).toContainText("৳1,000");
});
test("guest COD checkout produces a private order reference", async ({
  page,
}) => {
  await page.goto("/en/products/patali");
  await page.getByRole("button", { name: "No thanks", exact: true }).click();
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page.getByRole("button",{name:"Open shopping bag"}).click();
  await page.getByRole("link",{name:"Continue to checkout"}).click();
  await page.getByLabel("Full name").fill("Automated Test");
  await page.getByLabel("Mobile number").fill("01700000000");
  await page.getByLabel("District", { exact: true }).fill("Rajshahi");
  await page.getByLabel("Upazila / thana").fill("Boalia");
  await page
    .getByLabel("House, street & neighbourhood")
    .fill("Test-only road, house 4");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Place test order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  await expect(page.locator(".token")).toHaveText(/.{40,}/);
});
test("layout fits viewport and admin requires login", async ({ page }) => {
  await page.goto("/en");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.goto("/admin");
  await expect(
    page.getByRole("button", { name: "Sign in securely" }),
  ).toBeVisible();
});

test("registration and login routes start in the correct account mode", async ({
  page,
}) => {
  await page.goto("/bn/register");
  await expect(page.getByLabel("নাম")).toBeVisible();
  await expect(page.getByRole("button", { name: "অ্যাকাউন্ট খুলুন" })).toBeVisible();
  await page.getByRole("button", { name: "আগেই অ্যাকাউন্ট আছে" }).click();
  await expect(page.getByLabel("নাম")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "লগইন" })).toBeVisible();

  await page.goto("/en/register");
  await expect(page.getByLabel("Name")).toBeVisible();
  await page.goto("/en/login");
  await expect(page.getByLabel("Name")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await page.goto("/bn/account");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "আপনার অ্যাকাউন্ট",
  );
});

test("route contracts reject unknown categories, products, and admin paths", async ({
  page,
}) => {
  for (const route of [
    "/bn/category/unknown",
    "/en/category/unknown",
    "/bn/products/unknown",
    "/en/products/unknown",
    "/admin/unknown",
  ]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(404);
  }
});
