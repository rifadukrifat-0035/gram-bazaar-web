import { test, expect, type Page } from "@playwright/test";

const bag = (page: Page) => page.locator("[data-bag-destination]");

async function pauseFlights(page: Page, expected: number) {
  const flights = page.locator(".bag-flight");
  await expect(flights).toHaveCount(expected);
  await flights.evaluateAll((elements) => {
    for (const element of elements)
      for (const animation of element.getAnimations()) animation.pause();
  });
}

test("confirmed card add flies to bag, keeps focus and updates real count", async ({ page }) => {
  await page.goto("/en/shop");
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await expect(add).toBeEnabled();
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 0$/);
  await add.click();
  await pauseFlights(page, 1);
  await expect(add).toBeFocused();
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 1$/);
  await expect(page.getByRole("status").filter({ hasText: "Added to your bag" })).toBeVisible();
});

test("rapid confirmed additions keep independent flights and truthful count", async ({ page }) => {
  await page.goto("/en/shop");
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await add.click();
  await pauseFlights(page, 1);
  await add.click();
  await pauseFlights(page, 2);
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
  await bag(page).evaluate((element: HTMLElement) => {
    element.hidden = true;
  });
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
  await expect(page.getByRole("button", { name: "Add to bag", exact: true })).toHaveCount(0);
  await expect(page.locator(".bag-flight")).toHaveCount(0);
  await expect(bag(page)).toHaveAttribute("aria-label", /Open shopping bag 0$/);
});

test("route change cleans an active visual flight without altering cart state", async ({ page }) => {
  await page.goto("/en/shop");
  const add = page.getByRole("button", { name: "Add to bag", exact: true }).first();
  await add.click();
  await pauseFlights(page, 1);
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
