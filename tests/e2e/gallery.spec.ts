import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const origin = "http://127.0.0.1:4173";
test("owner builds, reorders and persists a bilingual gallery with accessible image switching", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.request.post("/api/auth/login", {
    headers: { Origin: origin },
    data: {
      email: "e2e-owner@example.test",
      password: "E2E-owner-password-2026!",
    },
  });
  const rows = await (await page.request.get("/api/admin/products")).json();
  const product = {
    ...rows.find((p: any) => p.id === "patali"),
    id: "gallery-" + randomUUID(),
    sku: randomUUID(),
    en: "Gallery " + randomUUID(),
    bn: "গ্যালারি " + randomUUID(),
  };
  expect(
    (
      await page.request.post("/api/admin/product", {
        headers: { Origin: origin },
        data: product,
      })
    ).ok(),
  ).toBeTruthy();
  const png =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const upload = await (
    await page.request.post("/api/admin/media", {
      headers: { Origin: origin },
      data: { data: png },
    })
  ).json();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Products", exact: true }).click();
  const edit = () =>
    page
      .getByRole("row")
      .filter({ hasText: product.en })
      .getByRole("button", { name: "Edit" })
      .click();
  await edit();
  const originalPrimary = product.image;
  await page
    .getByLabel("Upload product photograph", { exact: false })
    .setInputFiles({
      name: "primary.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  await expect(
    page.getByText("Photo uploaded. Save the product to apply it."),
  ).toBeVisible();
  const primary = await page.getByLabel("Image path or HTTPS URL").inputValue();
  await expect
    .poll(() =>
      page
        .getByAltText("Product image preview", { exact: true })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page
    .getByRole("button", { name: "Choose from media library", exact: true })
    .click();
  const primaryLibrary = page.getByRole("region", {
    name: "Media library",
    exact: true,
  });
  await expect(primaryLibrary.getByLabel("Image URL").first()).toHaveValue(
    primary,
  );
  await primaryLibrary
    .getByRole("button", { name: "Select image", exact: true })
    .first()
    .click();
  product.image = primary;
  const editor = page.getByRole("region", {
    name: "Additional product images",
    exact: true,
  });
  await editor
    .getByRole("button", { name: "Choose gallery image from media library" })
    .click();
  const library = editor.getByRole("region", {
    name: "Media library",
    exact: true,
  });
  await expect(library.locator("article").first()).toBeVisible();
  const url = await library.getByLabel("Image URL").nth(1).inputValue();
  expect(url).toBe(upload.url);
  await library
    .getByRole("button", { name: "Select image", exact: true })
    .nth(1)
    .click();
  const groups = editor.getByRole("group");
  await groups.nth(0).getByLabel("Bengali alt text").fill("গুড়ের কাছের দৃশ্য");
  await groups
    .nth(0)
    .getByLabel("English alt text")
    .fill("Close view of jaggery");
  await editor
    .getByRole("button", { name: "Add image reference", exact: true })
    .click();
  await groups
    .nth(1)
    .getByLabel("Image URL", { exact: true })
    .fill("/liquid.svg");
  await groups.nth(1).getByLabel("Bengali alt text").fill("তরল গুড়ের বাটি");
  await groups
    .nth(1)
    .getByLabel("English alt text")
    .fill("A bowl of liquid jaggery");
  await groups
    .nth(1)
    .getByRole("button", { name: "Move up", exact: true })
    .click();
  await expect(
    groups.nth(0).getByLabel("Image URL", { exact: true }),
  ).toHaveValue("/liquid.svg");
  const saved = async () =>
    (await (await page.request.get("/api/admin/products")).json()).find(
      (p: any) => p.id === product.id,
    );
  expect((await saved()).gallery).toEqual([]);
  expect((await saved()).image).toBe(originalPrimary);
  await page.getByRole("button", { name: "Save product", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Product editor" }),
  ).toHaveCount(0);
  expect((await saved()).gallery.map((i: any) => i.url)).toEqual([
    "/liquid.svg",
    url,
  ]);
  await page.reload();
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await edit();
  await expect(
    groups.nth(0).getByLabel("Image URL", { exact: true }),
  ).toHaveValue("/liquid.svg");
  for (const lang of ["bn", "en"]) {
    await page.goto(`/${lang}/products/${product.id}`);
    const gallery = page.locator(".product-gallery");
    const main = gallery.locator(".zoom-image img");
    await expect(main).toHaveAttribute("src", product.image);
    const second = gallery.getByRole("button", {
      name: lang === "bn" ? "ছবি দেখুন 2" : "Show image 2",
      exact: true,
    });
    await second.focus();
    await page.keyboard.press("Enter");
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await expect(main).toHaveAttribute(
      "alt",
      lang === "bn" ? "তরল গুড়ের বাটি" : "A bowl of liquid jaggery",
    );
    await expect(
      gallery.getByText(lang === "bn" ? "নমুনা চিত্র।" : "Demo image.", {
        exact: true,
      }),
    ).toBeVisible();
    await gallery
      .getByRole("button", {
        name: lang === "bn" ? "ছবি দেখুন 3" : "Show image 3",
        exact: true,
      })
      .click();
    await expect(main).toHaveAttribute("src", url);
    await expect(
      gallery.getByText(lang === "bn" ? "আপলোড করা ছবি।" : "Uploaded image.", {
        exact: true,
      }),
    ).toBeVisible();
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 850 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
  }
  const changed = {
    ...(await saved()),
    gallery: [
      {
        url: "/missing-gallery.png",
        alt_bn: "গুড়ের অন্য দৃশ্য",
        alt_en: "Another view of jaggery",
      },
    ],
  };
  expect(
    (
      await page.request.post("/api/admin/product", {
        headers: { Origin: origin },
        data: changed,
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto(`/en/products/${product.id}`);
  await page.getByRole("button", { name: "Show image 2", exact: true }).click();
  await expect(
    page.getByText("Image could not load. Choose another image.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show image 1", exact: true }).click();
  await expect(
    page.getByText("Product image loaded.", { exact: true }),
  ).toBeVisible();
  expect(
    (
      await page.request.post("/api/admin/product", {
        headers: { Origin: origin },
        data: { ...product, gallery: [] },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto(`/en/products/${product.id}`);
  await expect(page.locator(".gallery-thumbnails")).toHaveCount(0);
  expect((await page.request.get(upload.url)).ok()).toBeTruthy();
  // Continue the same owner workflow through CMS image replacement and stale-save rejection.
  const content = (await (await page.request.get("/api/catalog")).json())
    .content;
  await page.goto("/admin");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const form = page.getByRole("form", {
    name: "Storefront content & translations",
    exact: true,
  });
  for (const name of ["Hero image", "Mango collection image", "Story image"]) {
    const region = form.getByRole("region", { name, exact: true });
    await region
      .getByRole("button", { name: "Choose from media library", exact: true })
      .click();
    const picker = region.getByRole("region", {
      name: "Media library",
      exact: true,
    });
    await expect(picker.getByLabel("Image URL").first()).toHaveValue(primary);
    await picker
      .getByRole("button", { name: "Select image", exact: true })
      .first()
      .click();
  }
  await form
    .getByRole("button", { name: "Save website content", exact: true })
    .click();
  await expect(
    form.getByText("Website content saved.", { exact: true }),
  ).toBeVisible();
  const current = {
    ...content,
    hero_image: primary,
    mango_image: primary,
    story_image: primary,
  };
  expect(
    (await (await page.request.get("/api/catalog")).json()).content,
  ).toEqual(current);
  const stale = await page.request.post("/api/admin/settings", {
    headers: { Origin: origin },
    data: { key: "content", value: content, expectedContent: content },
  });
  expect(stale.status()).toBe(409);
  for (const lang of ["bn", "en"]) {
    await page.goto("/" + lang);
    for (const selector of [
      ".hero img",
      ".category-card.mango img",
      ".story-image img",
    ]) {
      const image = page.locator(selector).first();
      await expect(image).toHaveAttribute("src", primary);
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
    }
  }
  expect(
    (
      await page.request.post("/api/admin/settings", {
        headers: { Origin: origin },
        data: { key: "content", value: content, expectedContent: current },
      })
    ).ok(),
  ).toBeTruthy();

  expect(errors).toEqual([]);
});
