import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
const origin = "http://127.0.0.1:4173";

test("product images preview, recover from failure and persist only on save", async ({
  page,
}) => {
  const login = await page.request.post("/api/auth/login", {
    headers: { Origin: origin },
    data: {
      email: "e2e-owner@example.test",
      password: "E2E-owner-password-2026!",
    },
  });
  expect(login.ok()).toBeTruthy();
  const products = await (await page.request.get("/api/admin/products")).json();
  const product = {
    ...products.find((p: { id: string }) => p.id === "patali"),
    id: `r3a-${randomUUID()}`,
    sku: `R3A-${randomUUID()}`,
    en: `Preview ${randomUUID()}`,
    bn: `ছবি পরীক্ষা ${randomUUID()}`,
  };
  expect(
    (
      await page.request.post("/api/admin/product", {
        headers: { Origin: origin },
        data: product,
      })
    ).ok(),
  ).toBeTruthy();
  const savedImage = async () => {
    const rows = await (await page.request.get("/api/admin/products")).json();
    return rows.find((p: { id: string }) => p.id === product.id).image;
  };
  await page.goto("/admin");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  const edit = async () =>
    page
      .getByRole("row")
      .filter({ hasText: product.en })
      .getByRole("button", { name: "Edit" })
      .click();
  await edit();
  const field = page.getByLabel("Image path or HTTPS URL");
  const preview = page.getByAltText("Product image preview", { exact: true });
  const loaded = async () => {
    await expect(
      page.getByText("Image preview loaded.", { exact: true }),
    ).toBeVisible();
    expect(
      await preview.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    ).toBeTruthy();
  };
  await expect(preview).toHaveAttribute("src", product.image);
  await loaded();
  const viewport = page.viewportSize()!;
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 850 });
    const box = await preview.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize(viewport);
  await field.focus();
  await page.keyboard.press("Tab");
  await expect(
    page.getByLabel("Upload product photograph", { exact: false }),
  ).toBeFocused();
  await field.fill("/liquid.svg");
  await loaded();
  expect(await savedImage()).toBe(product.image);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await edit();
  await expect(field).toHaveValue(product.image);
  await loaded();

  // Deterministic loading, success, and broken-image states without external requests.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("https://images.example.test/preview.png", async (route) => {
    await gate;
    await route.fulfill({ contentType: "image/png", body: png });
  });
  await field.fill("https://images.example.test/preview.png");
  await expect(
    page.getByText("Loading image preview…", { exact: true }),
  ).toBeVisible();
  release();
  await loaded();
  await field.fill("/missing-r3a-image.png");
  await expect(
    page.getByText("Image preview could not load. Check the image reference."),
  ).toBeVisible();
  await field.fill("javascript:alert(1)");
  await expect(preview).toHaveCount(0);
  await field.fill(product.image);
  await loaded();

  const upload = page.getByLabel("Upload product photograph", { exact: false });
  await upload.setInputFiles({
    name: "bad.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg/>"),
  });
  await expect(page.getByText(/Upload failed: choose/)).toBeVisible();
  await expect(field).toHaveValue(product.image);
  await upload.setInputFiles({
    name: "big.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(2000001),
  });
  await expect(field).toHaveValue(product.image);
  // MIME alone cannot bypass the server's signature checks.
  await upload.setInputFiles({
    name: "fake.png",
    mimeType: "image/png",
    buffer: Buffer.from("<html>not an image</html>"),
  });
  await expect(
    page.getByText(
      "Upload failed. Existing image reference preserved. Try again.",
    ),
  ).toBeVisible();
  await expect(field).toHaveValue(product.image);
  await loaded();
  expect(await savedImage()).toBe(product.image);

  let finishUpload!: () => void;
  const uploadGate = new Promise<void>((resolve) => {
    finishUpload = resolve;
  });
  await page.route("**/api/admin/media", async (route) => {
    await uploadGate;
    await route.continue();
  });
  await upload.setInputFiles({
    name: "preview.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(
    page.getByText("Uploading image…", { exact: true }),
  ).toBeVisible();
  await expect(preview).toHaveAttribute("src", /^blob:/);
  await loaded();
  await expect(
    page.getByRole("button", { name: "Save product", exact: true }),
  ).toBeDisabled();
  finishUpload();
  await expect(
    page.getByText("Photo uploaded. Save the product to apply it."),
  ).toBeVisible();
  await expect(field).toHaveValue(/^\/api\/media\//);
  await loaded();
  const uploaded = await field.inputValue();
  expect(await savedImage()).toBe(product.image);
  await page.getByRole("button", { name: "Save product", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Product editor" }),
  ).toHaveCount(0);
  expect(await savedImage()).toBe(uploaded);
  await page.reload();
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await edit();
  await expect(field).toHaveValue(uploaded);
  await loaded();

  await field.fill("/liquid.svg");
  await loaded();
  await page.getByRole("button", { name: "Save product", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Product editor" }),
  ).toHaveCount(0);
  expect(await savedImage()).toBe("/liquid.svg");

  for (const [image, en, bn] of [
    [uploaded, "Uploaded image.", "আপলোড করা ছবি।"],
    ["/patali-demo.webp", "Demo image.", "নমুনা চিত্র।"],
    ["/r3a-content.png", "Content image.", "কনটেন্টের ছবি।"],
  ]) {
    if (image === "/r3a-content.png")
      await page.route("**/r3a-content.png", (route) =>
        route.fulfill({ contentType: "image/png", body: png }),
      );
    expect(
      (
        await page.request.post("/api/admin/product", {
          headers: { Origin: origin },
          data: { ...product, image },
        })
      ).ok(),
    ).toBeTruthy();
    for (const [lang, label] of [
      ["en", en],
      ["bn", bn],
    ]) {
      await page.goto(`/${lang}/products/${product.id}`);
      await expect(
        page.locator(".product-detail").getByText(label, { exact: true }),
      ).toBeVisible();
      const img = page.locator(".product-detail img");
      await expect(img).toHaveAttribute("src", image);
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
  }
});
