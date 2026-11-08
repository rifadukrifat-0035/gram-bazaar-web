import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const stage = process.env.R4_CAPTURE_STAGE ?? "current";
test("R4 rendered foundation and bilingual screenshot evidence", async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const width = info.project.name === "mobile" ? 390 : 1440;
  await page.setViewportSize({ width, height: 1000 });
  await mkdir(`/tmp/gram-r4-${stage}`, { recursive: true });
  for (const lang of ["en", "bn"]) {
    await page.goto("/" + lang);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({
      path: `/tmp/gram-r4-${stage}/${lang}-${width}-top.png`,
      scale: "css",
      animations: "disabled",
    });
    await page.screenshot({
      path: `/tmp/gram-r4-${stage}/${lang}-${width}-home.png`,
      fullPage: true,
      scale: "css",
      animations: "disabled",
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
});

test("R4 mobile navigation supports keyboard Escape and data-driven links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/en");
  const toggle = page.getByRole("button", { name: "Menu", exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(
    page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: "Date palm jaggery", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("R4 catalogue and product render with clear empty results", async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const width = info.project.name === "mobile" ? 390 : 1440;
  await page.setViewportSize({ width, height: 1000 });
  await mkdir(`/tmp/gram-r4-${stage}`, { recursive: true });
  for (const lang of ["en", "bn"]) {
    for (const route of ["shop", "products/patali"]) {
      await page.goto(`/${lang}/${route}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (route.startsWith("products/"))
        await expect(
          page.getByText(
            lang === "bn" ? "ছবি লোড হয়েছে।" : "Product image loaded.",
            { exact: true },
          ),
        ).toBeVisible();
      await page.screenshot({
        path: `/tmp/gram-r4-${stage}/${lang}-${width}-${route.replaceAll("/", "-")}.png`,
        scale: "css",
        animations: "disabled",
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
  }
  await page.goto("/en/shop");
  await page
    .getByRole("combobox", { name: "Search products" })
    .fill("no-such-harvest");
  await expect(
    page.getByRole("heading", { name: "Nothing in this corner of the pantry" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page.locator("article.product")).not.toHaveCount(0);
});

test("R4 drawer contains focus, returns it on Escape and customer pages remain usable", async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const width = info.project.name === "mobile" ? 390 : 1440;
  await page.setViewportSize({ width, height: 1000 });
  await mkdir(`/tmp/gram-r4-${stage}`, { recursive: true });
  await page.goto("/en/products/patali");
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  const trigger = page.getByRole("button", {
    name: /^Open shopping bag \d+$/,
    exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole("dialog", {
    name: "Shopping bag",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("link", { name: "View full bag" }).focus();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Close bag" })).toBeFocused();
  await page.screenshot({
    path: `/tmp/gram-r4-${stage}/en-${width}-drawer.png`,
    scale: "css",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe(
    "hidden",
  );
  for (const lang of ["en", "bn"]) {
    for (const route of ["checkout", "login", "tracking", "about"]) {
      await page.goto(`/${lang}/${route}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (route === "checkout")
        await expect(
          page.getByLabel(lang === "bn" ? "পূর্ণ নাম" : "Full name", {
            exact: true,
          }),
        ).toBeVisible();
      await page.screenshot({
        path: `/tmp/gram-r4-${stage}/${lang}-${width}-${route}.png`,
        scale: "css",
        animations: "disabled",
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
  }
});

test("R4 business workspace keeps real metrics and product media controls usable", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const width = info.project.name === "mobile" ? 390 : 1440;
  await page.setViewportSize({ width, height: 1000 });
  await mkdir(`/tmp/gram-r4-${stage}`, { recursive: true });
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Welcome back." }),
  ).toBeVisible();
  await page.screenshot({
    path: `/tmp/gram-r4-${stage}/admin-${width}-signin.png`,
    scale: "css",
    animations: "disabled",
  });
  await page
    .getByLabel("Email", { exact: true })
    .fill("e2e-admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("E2E-staff-password-2026!");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(
    page.getByRole("heading", { name: "Your business, at a glance." }),
  ).toBeVisible();
  await expect(page.getByLabel("Reporting period")).toHaveValue("30");
  const nav = page.getByRole("navigation", { name: "Business workspace" });
  for (const tab of [
    "Overview",
    "Products",
    "Orders",
    "Customers",
    "Analytics",
    "Settings",
  ]) {
    await nav.getByRole("button", { name: tab, exact: true }).click();
    await expect(
      nav.getByRole("button", { name: tab, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await page.screenshot({
      path: `/tmp/gram-r4-${stage}/admin-${width}-${tab.toLowerCase()}.png`,
      scale: "css",
      animations: "disabled",
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await nav.getByRole("button", { name: "Products", exact: true }).click();
  await page
    .getByRole("row")
    .filter({ hasText: "GB-PATALI" })
    .getByRole("button", { name: "Edit" })
    .click();
  await page
    .getByRole("heading", { name: "Product editor", exact: true })
    .scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page
        .getByAltText("Product image preview", { exact: true })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.screenshot({
    path: `/tmp/gram-r4-${stage}/admin-${width}-editor.png`,
    scale: "css",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Choose from media library", exact: true })
    .click();
  const library = page.getByRole("region", {
    name: "Media library",
    exact: true,
  });
  await library.scrollIntoViewIfNeeded();
  await expect(
    library.getByRole("heading", { name: "Media library" }),
  ).toBeVisible();
  await page.screenshot({
    path: `/tmp/gram-r4-${stage}/admin-${width}-media.png`,
    scale: "css",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Add image reference", exact: true })
    .click();
  const gallery = page.getByRole("region", {
    name: "Additional product images",
    exact: true,
  });
  await gallery.getByLabel("Image URL", { exact: true }).fill("/mango.svg");
  await gallery.getByLabel("Bengali alt text").fill("আমের মৌসুমি ছবি");
  await gallery
    .getByLabel("English alt text")
    .fill("Seasonal mango illustration");
  await gallery.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `/tmp/gram-r4-${stage}/admin-${width}-gallery.png`,
    scale: "css",
    animations: "disabled",
  });
  // Draft visual inspection must not persist product references.
  const rows = await (await page.request.get("/api/admin/products")).json();
  expect(
    rows.find((p: { id: string }) => p.id === "patali").gallery,
  ).not.toEqual([
    {
      url: "/mango.svg",
      alt_bn: "আমের মৌসুমি ছবি",
      alt_en: "Seasonal mango illustration",
    },
  ]);
  await nav.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("heading", { name: "Storefront content & translations" })
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `/tmp/gram-r4-${stage}/admin-${width}-cms.png`,
    scale: "css",
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
});
