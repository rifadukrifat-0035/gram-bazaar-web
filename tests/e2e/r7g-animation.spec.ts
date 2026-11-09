import { test, expect, type Page } from "@playwright/test";

const bag = (page: Page) => page.locator("[data-bag-destination]");

test("confirmed card add flies to bag, keeps focus and updates real count", async ({ page }) => {
  await page.goto("/en/shop");
  await page.addStyleTag({ content: ".bag-flight{animation-play-state:paused!important}" });
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await expect(add).toBeEnabled();
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 0$/);
  await add.click();
  await expect(add).toBeFocused();
  await expect(page.locator(".bag-flight")).toHaveCount(1);
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 1$/);
  await expect(page.getByRole("status").filter({ hasText: "Added to your bag" })).toBeVisible();
});

test("rapid confirmed additions keep independent flights and truthful count", async ({ page }) => {
  await page.goto("/en/shop");
  await page.addStyleTag({ content: ".bag-flight{animation-play-state:paused!important}" });
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await add.click();
  await add.click();
  await expect(page.locator(".bag-flight")).toHaveCount(2);
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 2$/);
});

test("reduced motion keeps instant feedback without a flying thumbnail", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/shop");
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await add.click();
  await expect(page.locator(".bag-flight")).toHaveCount(0);
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 1$/);
  await expect(page.getByRole("status").filter({ hasText: "Added to your bag" })).toBeVisible();
});

test("missing bag destination falls back to inline confirmation", async ({ page }) => {
  await page.goto("/en/shop");
  await page.addStyleTag({ content: "[data-bag-destination]{display:none!important}" });
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await add.click();
  await expect(page.locator(".bag-flight")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Added to your bag" })).toBeVisible();
});

test("seasonal zero-stock product stays unavailable without false success", async ({ page }) => {
  await page.goto("/en/products/himsagar");
  const add = page.getByRole("button", { name: "Add to bag", exact: true });
  await expect(add).toBeDisabled();
  await expect(page.locator(".bag-flight")).toHaveCount(0);
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 0$/);
});

test("draft mustard oil remains non-orderable and never creates animation feedback", async ({ page }) => {
  await page.goto("/en/products/mustard-oil");
  const add = page.getByRole("button", { name: "Add to bag", exact: true });
  await expect(add).toBeDisabled();
  await expect(page.locator(".bag-flight")).toHaveCount(0);
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 0$/);
});

test("route change cleans an active visual flight without altering cart state", async ({ page }) => {
  await page.goto("/en/shop");
  await page.addStyleTag({ content: ".bag-flight{animation-play-state:paused!important}" });
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await add.click();
  await expect(page.locator(".bag-flight")).toHaveCount(1);
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator(".bag-flight")).toHaveCount(0);
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 1$/);
});

test("selected product preview is clearly illustrative in both languages", async ({ page }) => {
  const cases = [
    ["en", "Explore illustrative preview", "ILLUSTRATION · NOT ACTUAL PRODUCT PHOTOGRAPHY"],
    ["bn", "ইলাস্ট্রেটিভ প্রিভিউ দেখুন", "ইলাস্ট্রেশন · বাস্তব পণ্যের ছবি নয়"],
  ] as const;
  for (const [lang, summary, label] of cases) {
    await page.goto("/" + lang + "/products/himsagar");
    const toggle = page.getByText(summary, { exact: true });
    await toggle.click();
    await expect(page.getByText(label, { exact: true })).toBeVisible();
    await toggle.click();
    await expect(page.getByText(label, { exact: true })).toBeHidden();
  }
});
