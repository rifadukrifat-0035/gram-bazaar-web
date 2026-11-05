import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const origin = "http://127.0.0.1:4173";
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

test("owner reuses an uploaded image with copy, pagination and durable product selection", async ({
  page,
  context,
}) => {
  expect(
    (
      await page.request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: {
          email: "e2e-owner@example.test",
          password: "E2E-owner-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
  const rows = await (await page.request.get("/api/admin/products")).json();
  const product = {
    ...rows.find((p: { id: string }) => p.id === "patali"),
    id: "library-" + randomUUID(),
    sku: randomUUID(),
    en: "Library " + randomUUID(),
    bn: "লাইব্রেরি " + randomUUID(),
  };
  expect(
    (
      await page.request.post("/api/admin/product", {
        headers: { Origin: origin },
        data: product,
      })
    ).ok(),
  ).toBeTruthy();
  for (let i = 0; i < 13; i++)
    expect(
      (
        await page.request.post("/api/admin/media", {
          headers: { Origin: origin },
          data: { data: png },
        })
      ).ok(),
    ).toBeTruthy();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  const edit = () =>
    page
      .getByRole("row")
      .filter({ hasText: product.en })
      .getByRole("button", { name: "Edit" })
      .click();
  await edit();
  await page.getByRole("button", { name: "Choose from media library" }).click();
  const library = page.getByRole("region", {
    name: "Media library",
    exact: true,
  });
  await expect(library.locator("article")).toHaveCount(12);
  await expect(
    library.getByRole("button", { name: "Previous images" }),
  ).toBeDisabled();
  const first = await library
    .getByLabel("Image URL", { exact: true })
    .first()
    .inputValue();
  await library.getByRole("button", { name: "Next images" }).click();
  await expect(library.getByText("Page 2", { exact: true })).toBeVisible();
  await library.getByRole("button", { name: "Previous images" }).click();
  await expect(library.getByLabel("Image URL").first()).toHaveValue(first);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await library.getByRole("button", { name: "Copy image URL" }).first().click();
  await expect(
    library.getByText("Image URL copied.", { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(first);
  await library
    .getByRole("button", { name: "Select image", exact: true })
    .first()
    .click();
  await expect(page.getByLabel("Image path or HTTPS URL")).toHaveValue(first);
  await expect(
    page.getByText("Image preview loaded.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Choose from media library" }),
  ).toBeFocused();
  const saved = async () =>
    (await (await page.request.get("/api/admin/products")).json()).find(
      (p: { id: string }) => p.id === product.id,
    ).image;
  expect(await saved()).toBe(product.image);
  await page.getByRole("button", { name: "Save product", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Product editor" }),
  ).toHaveCount(0);
  expect(await saved()).toBe(first);
  await page.reload();
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await edit();
  await expect(page.getByLabel("Image path or HTTPS URL")).toHaveValue(first);
  await expect
    .poll(() =>
      page
        .getByAltText("Product image preview", { exact: true })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test("media library handles empty, loading, list errors and thumbnail failures", async ({
  page,
}) => {
  await page.request.post("/api/auth/login", {
    headers: { Origin: origin },
    data: {
      email: "e2e-owner@example.test",
      password: "E2E-owner-password-2026!",
    },
  });
  await page.goto("/admin");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await page.getByRole("button", { name: "Add product" }).click();
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  await page.route("**/api/admin/media?*", async (route) => {
    await gate;
    await route.fulfill({ json: { items: [], nextCursor: null } });
  });
  await page.getByRole("button", { name: "Choose from media library" }).click();
  await expect(
    page.getByText("Loading media library…", { exact: true }),
  ).toBeVisible();
  release();
  await expect(page.getByText("No uploaded images yet.")).toBeVisible();
  await page.unroute("**/api/admin/media?*");
  await page.route("**/api/admin/media?*", (route) =>
    route.fulfill({ status: 403, json: { error: "Forbidden" } }),
  );
  await page.getByRole("button", { name: "Close media library" }).click();
  await page.getByRole("button", { name: "Choose from media library" }).click();
  await expect(
    page
      .getByRole("region", { name: "Media library", exact: true })
      .getByRole("alert"),
  ).toContainText("Media library could not load");
  await page.unroute("**/api/admin/media?*");
  await page.route("**/api/admin/media?*", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "broken",
            mime: "image/png",
            size_bytes: 12,
            created_at: null,
            url: "/api/media/broken",
          },
        ],
        nextCursor: null,
      },
    }),
  );
  await page.getByRole("button", { name: "Retry media library" }).click();
  await expect(page.getByText("Thumbnail could not load.")).toBeVisible();
});
