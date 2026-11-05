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
      animations: "disabled",
    });
    await page.screenshot({
      path: `/tmp/gram-r4-${stage}/${lang}-${width}-home.png`,
      fullPage: true,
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
    .getByRole("textbox", { name: "Search products" })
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
    name: "Open shopping bag",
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
