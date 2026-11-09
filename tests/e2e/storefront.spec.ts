import { actOnOrder } from "./order-review-actions";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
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
  await page.getByRole("button", { name: "ব্যাগ খুলুন" }).click();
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
  const orderResponsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/orders" &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Place test order" }).click();
  const orderResponse = await orderResponsePromise;
  expect(orderResponse.status()).toBe(201);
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

test("English catalogue search, filtering, sorting and empty results work", async ({
  page,
}) => {
  await page.goto("/en/search");
  const search = page.getByPlaceholder("Find something delicious…");
  await search.fill("Patali");
  await expect(
    page.locator("article.product").filter({ hasText: "Patali date palm jaggery" }),
  ).toHaveCount(1);
  await expect(
    page.locator("article.product").filter({ hasText: "Liquid date palm jaggery" }),
  ).toHaveCount(0);
  await page
    .locator("article.product")
    .filter({ hasText: "Patali date palm jaggery" })
    .getByRole("link", { name: "Patali date palm jaggery" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/products\/patali$/);
  await page.goBack();
  await expect(search).toBeVisible();

  await search.fill("");
  const category = page.getByRole("combobox", { name: "Category" });
  await category.selectOption("mango");
  await expect(page).toHaveURL(/\/en\/category\/mango$/);
  await expect(
    page.locator("article.product").filter({ hasText: "Himsagar mangoes" }),
  ).toBeVisible();
  await expect(
    page.locator("article.product").filter({ hasText: "Patali date palm jaggery" }),
  ).toHaveCount(0);
  await page.getByRole("combobox", { name: "Sort" }).selectOption("high");
  await expect(page.locator("article.product h3").first()).toHaveText("Rupali mangoes");
  await page.getByRole("checkbox", { name: "Available" }).check();
  await expect(page.getByRole("link", { name: "Himsagar mangoes" })).toHaveCount(0);

  await search.fill("no-such-product");
  await expect(page.locator("article.product")).toHaveCount(0);
});

test("Bengali catalogue navigation and browser-local wishlist persistence work", async ({
  page,
}) => {
  await page.goto("/bn/shop");
  const patali = page.locator("article.product").filter({ hasText: "পাটালি খেজুরের গুড়" });
  await expect(patali).toBeVisible();
  await patali.getByRole("button", { name: "পছন্দের তালিকা" }).click();
  await page.goto("/bn/wishlist");
  await expect(page.getByRole("heading", { name: "পছন্দের পণ্য" })).toBeVisible();
  await expect(
    page.locator("article.product").filter({ hasText: "পাটালি খেজুরের গুড়" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.locator("article.product").filter({ hasText: "পাটালি খেজুরের গুড়" }),
  ).toBeVisible();
  await page.locator("article.product").getByRole("button", { name: "পছন্দের তালিকা" }).click();
  await expect(page.locator("article.product")).toHaveCount(0);
});

test("cart supports weight, quantity, subtotal, removal and refresh persistence", async ({
  page,
}) => {
  await page.goto("/en/shop");
  await page.waitForLoadState("networkidle");
  const patali = page.locator("article.product").filter({ hasText: "Patali date palm jaggery" });
  const weight = patali.getByRole("combobox", { name: "Package weight" });
  await weight.selectOption("1000");
  await expect(weight).toHaveValue("1000");
  await patali.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("button", { name: "Open shopping bag" }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("button", { name: "Increase" }).click();
  await expect(drawer).toContainText("৳1,000");
  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { name: "Your shopping bag" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Open shopping bag" })).toContainText("2");
  await expect(page.getByRole("heading", { name: "Your shopping bag" })).toBeVisible();
  await page.getByRole("button", { name: "Decrease" }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("heading", { name: "Your bag is waiting" })).toBeVisible();
});

test("Bengali guest COD checkout creates a private test order", async ({ page }) => {
  await page.goto("/bn/products/patali");
  const consent = page.getByRole("button", { name: "না", exact: true });
  if (await consent.count()) await consent.click();
  await page.getByRole("button", { name: "ব্যাগে যোগ করুন", exact: true }).click();
  await page.getByRole("button", { name: "ব্যাগ খুলুন" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "অর্ডার করুন" }).click();
  await page.getByLabel("পূর্ণ নাম").fill("স্বয়ংক্রিয় পরীক্ষা");
  await page.getByLabel("মোবাইল নম্বর").fill("01700000000");
  await page.getByLabel("জেলা", { exact: true }).fill("Rajshahi");
  await page.getByLabel("উপজেলা / থানা").fill("Boalia");
  await page.getByLabel("বাড়ি, রাস্তা ও এলাকার ঠিকানা").fill("পরীক্ষার রাস্তা, বাড়ি ৪");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "অর্ডার নিশ্চিত করুন" }).click();
  await expect(page.getByRole("heading", { name: "ধন্যবাদ!" })).toBeVisible();
  await expect(page.locator(".token")).toHaveText(/.{40,}/);
});

test("customer registration, session, addresses, order history and private tracking", async ({
  page,
}) => {
  const email = `customer-${Date.now()}@example.test`;
  const password = "Customer-test-password-2026!";
  await page.goto("/en/register");
  await page.getByLabel("Name").fill("Browser Customer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: /Welcome, Browser Customer/ })).toBeVisible();

  await page.goto("/en/account");
  await page.getByPlaceholder("New address").fill("Disposable test address, Rajshahi");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("Disposable test address, Rajshahi")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: /Welcome, Browser Customer/ })).toBeVisible();

  await page.goto("/en/products/patali");
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page.getByRole("button", { name: "Open shopping bag" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Continue to checkout" }).click();
  await page.getByLabel("Full name").fill("Browser Customer");
  await page.getByLabel("Mobile number").fill("01700000000");
  await page.getByLabel("District", { exact: true }).fill("Rajshahi");
  await page.getByLabel("Upazila / thana").fill("Boalia");
  await page.getByLabel("Use a saved address").selectOption({
    label: "Disposable test address, Rajshahi",
  });
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Place test order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  const reference = await page.locator("h2").textContent();
  const token = await page.locator(".token").textContent();
  expect(reference).toMatch(/^GB-/);
  expect(token).toMatch(/^.{40,}$/);

  await page.goto("/en/tracking");
  await page.getByLabel("Order reference").fill(reference!);
  await page.getByLabel("Private tracking code").fill(token!);
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByRole("heading", { name: reference! })).toBeVisible();
  await page.getByLabel("Private tracking code").fill("invalid-token");
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.locator(".error")).toBeVisible();

  await page.goto("/en/account");
  await expect(page.getByText(reference!)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /Welcome, Browser Customer/ })).toBeVisible();
});

test("Bengali account validation and customer authorization boundary", async ({
  page,
}) => {
  await page.goto("/bn/register");
  await page.getByLabel("ইমেইল").fill("not-an-email");
  await page.getByLabel(/পাসওয়ার্ড/).fill("short");
  await page.getByRole("button", { name: "অ্যাকাউন্ট খুলুন" }).click();
  await expect(page.getByLabel("ইমেইল")).toBeVisible();
  await page.goto("/bn/login");
  await page.getByLabel("ইমেইল").fill("missing@example.test");
  await page.getByLabel(/পাসওয়ার্ড/).fill("invalid-password-2026");
  await page.getByRole("button", { name: "লগইন" }).click();
  await expect(page.locator(".error")).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("button", { name: "Sign in securely" })).toBeVisible();
});

test("owner and staff can perform authorized admin workflows", async ({ page }) => {
  const key = randomUUID();
  const orderResponse = await page.request.post("/api/orders", {
    headers: { Origin: "http://127.0.0.1:4173" },
    data: {
      key,
      token: randomUUID() + randomUUID(),
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "Admin Disposable Customer",
        phone: "01700000000",
        division: "Rajshahi",
        district: "Rajshahi",
        upazila: "Boalia",
        address: "Admin test road",
      },
      method: "home",
      accepted: true,
      expectedTotal: 37000,
    },
  });
  expect(orderResponse.ok()).toBeTruthy();
  const order = await orderResponse.json();

  await page.goto("/admin");
  await page.getByLabel("Email").fill("e2e-owner@example.test");
  await page.getByLabel("Password").fill("E2E-owner-password-2026!");
  const loginResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/auth/login" &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in securely" }).click();
  const signedIn = await loginResponse;
  expect(signedIn.status(), await signedIn.text()).toBe(200);
  await expect(page.getByRole("heading", { name: "Your business, at a glance." })).toBeVisible();

  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page.getByPlaceholder("Search reference, customer or phone").fill(order.id);
  await page.getByRole("button",{name:"Search orders",exact:true}).click();
  const row = page.getByRole("row").filter({ hasText: order.id });
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "Export CSV" }).click();
  await row.getByRole("button", { name: /Manage/ }).click();
  await expect(page.getByRole("button", { name: "Print invoice" })).toBeVisible();
  await page.getByRole("button", { name: "Print invoice" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  const move = async (next: string) => {
    await page.getByRole("row").filter({ hasText: order.id }).getByRole("button", { name: /Manage/ }).click();
    await actOnOrder(page,next);
    await expect(page.getByRole("row").filter({ hasText: order.id })).toContainText(next);
  };
  await move("confirmed");
  for (const next of ["packing", "ready", "shipped", "delivered"]) await move(next);

  await page.getByRole("button", { name: "Products" }).click();
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel("Product ID").fill(`e2e-product-${Date.now()}`);
  await page.getByLabel("SKU").fill(`E2E-${Date.now()}`);
  await page.locator('input[name="en"]').first().fill("Disposable Admin Product");
  await page.locator('input[name="bn"]').first().fill("পরীক্ষার প্রশাসনিক পণ্য");
  await page.locator('input[name="description_en"]').first().fill("Disposable browser test product");
  await page.locator('input[name="description_bn"]').first().fill("ব্রাউজার পরীক্ষার অস্থায়ী পণ্য");
  await page.locator('input[name="price"]').first().fill("700");
  await page.locator('input[name="cost"]').first().fill("400");
  await page.locator('input[name="stock"]').first().fill("12");
  await page.locator('input[name="threshold"]').first().fill("2");
  await page.locator('input[name="weights"]').first().fill("500,1000");
  await page.locator('input[type="file"]').setInputFiles({
    name: "e2e.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64"),
  });
  await expect(page.getByText("Photo uploaded. Save the product to apply it.")).toBeVisible();
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByText("Disposable Admin Product")).toBeVisible();

  await page.getByRole("button", { name: "Customers" }).click();
  await page.getByLabel("Customer phone",{exact:true}).fill("01700000000");
  await page.getByRole("button",{name:"Find customer",exact:true}).click();
  await expect(page.getByRole("button",{name:new RegExp(order.id)})).toBeVisible();
  await page.getByLabel("Private staff note").fill("Disposable customer note");
  await page.getByRole("button", { name: "Save note" }).click();

  await page.getByRole("button", { name: "Analytics" }).click();
  await expect(page.getByText("Daily traffic")).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Save website content" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Saved successfully$/ })).toBeVisible();

  await page.request.post("/api/auth/logout", {
    headers: { Origin: "http://127.0.0.1:4173" },
    data: {},
  });
  await page.reload();
  await page.getByLabel("Email").fill("e2e-inventory@example.test");
  await page.getByLabel("Password").fill("E2E-staff-password-2026!");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page.getByRole("button", { name: "Products" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Orders", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add product" })).toHaveCount(0);
  await page.request.post("/api/auth/logout", {
    headers: { Origin: "http://127.0.0.1:4173" },
    data: {},
  });
  await page.reload();
  await page.getByLabel("Email").fill("e2e-orders@example.test");
  await page.getByLabel("Password").fill("E2E-staff-password-2026!");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page.getByRole("button", { name: "Orders", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Customers" })).toHaveCount(0);
});
