import { test, expect } from "@playwright/test";
const origin = "http://127.0.0.1:4173";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

test("CMS previews, uploads and media reuse persist without losing unrelated content", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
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
  const current = (await (await page.request.get("/api/catalog")).json())
    .content;
  const baseline = {
    ...current,
    r3c_extension: "Unknown CMS key must survive",
  };
  expect(
    (
      await page.request.post("/api/admin/settings", {
        headers: { Origin: origin },
        data: { key: "content", value: baseline, expectedContent: current },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const form = page.getByRole("form", {
    name: "Storefront content & translations",
    exact: true,
  });
  const hero = form.getByRole("region", { name: "Hero image", exact: true });
  const mango = form.getByRole("region", {
    name: "Mango collection image",
    exact: true,
  });
  const story = form.getByRole("region", { name: "Story image", exact: true });
  const field = (region: typeof hero) =>
    region.getByRole("textbox", { name: /path or HTTPS URL/ });
  const loaded = async (region: typeof hero) => {
    await expect(
      region.getByText("Image preview loaded.", { exact: true }),
    ).toBeVisible();
    expect(
      await region
        .locator(".product-image-preview img")
        .evaluate((img: HTMLImageElement) => img.naturalWidth > 0),
    ).toBeTruthy();
  };
  await expect(field(hero)).toHaveValue(baseline.hero_image);
  await expect(field(mango)).toHaveValue(baseline.mango_image);
  await expect(field(story)).toHaveValue(baseline.story_image);
  await loaded(story);
  await expect(story.getByAltText("Story image preview")).toHaveAttribute(
    "src",
    baseline.story_image,
  );
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const section of [hero, mango, story]) {
      const box = await section
        .getByRole("textbox", { name: /path or HTTPS URL/ })
        .boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await field(story).fill("/missing-cms-image.png");
  await expect(
    story.getByText("Image preview could not load. Check the image reference."),
  ).toBeVisible();
  await field(story).fill("javascript:alert(1)");
  await expect(story.locator(".product-image-preview img")).toHaveCount(0);
  await form
    .getByRole("button", { name: "Save website content", exact: true })
    .click();
  await expect(
    form.getByText(
      "Changed image fields require a valid public path or HTTPS URL.",
    ),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/catalog")).json()).content,
  ).toEqual(baseline);
  await field(story).fill("/liquid-demo.webp");
  await loaded(story);
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/admin/media", async (route) => {
    await pending;
    await route.continue();
  });
  await hero
    .getByLabel("Upload hero image", { exact: false })
    .setInputFiles({ name: "hero.png", mimeType: "image/png", buffer: png });
  await expect(
    hero.getByText("Uploading image…", { exact: true }),
  ).toBeVisible();
  await expect(hero.locator(".product-image-preview img")).toHaveAttribute(
    "src",
    /^blob:/,
  );
  await expect(
    form.getByRole("button", { name: "Save website content", exact: true }),
  ).toBeDisabled();
  // Rerender another field while an upload is pending; it must not invalidate the upload.
  await form
    .getByRole("textbox", { name: "r3c extension", exact: true })
    .fill("Editing during upload");
  await form
    .getByRole("textbox", { name: "r3c extension", exact: true })
    .fill(baseline.r3c_extension);
  finish();
  await expect(
    hero.getByText("Photo uploaded. Save website content to apply it."),
  ).toBeVisible();
  await loaded(hero);
  const heroUrl = await field(hero).inputValue();
  await mango
    .getByRole("button", { name: "Choose from media library" })
    .click();
  const library = mango.getByRole("region", {
    name: "Media library",
    exact: true,
  });
  await expect(library.locator("article").first()).toBeVisible();
  const mangoUrl = await library.getByLabel("Image URL").first().inputValue();
  await library
    .getByRole("button", { name: "Select image", exact: true })
    .first()
    .click();
  await loaded(mango);
  await expect(
    form.getByText("Unsaved website content changes.", { exact: true }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/catalog")).json()).content,
  ).toEqual(baseline);
  // A failed content save keeps the entire draft and can be retried.
  await page.route(
    "**/api/admin/settings",
    (route) => route.fulfill({ status: 500, json: { error: "Test failure" } }),
    { times: 1 },
  );
  await form
    .getByRole("button", { name: "Save website content", exact: true })
    .click();
  await expect(
    form.getByText("Website content could not save. Your draft is preserved."),
  ).toBeVisible();
  await expect(field(hero)).toHaveValue(heroUrl);
  await form
    .getByRole("button", { name: "Save website content", exact: true })
    .click();
  await expect(
    form.getByText("Website content saved.", { exact: true }),
  ).toBeVisible();
  const expected = {
    ...baseline,
    hero_image: heroUrl,
    mango_image: mangoUrl,
    story_image: "/liquid-demo.webp",
  };
  expect(
    (await (await page.request.get("/api/catalog")).json()).content,
  ).toEqual(expected);
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(field(hero)).toHaveValue(heroUrl);
  await expect(field(mango)).toHaveValue(mangoUrl);
  await expect(field(story)).toHaveValue(expected.story_image);
  await expect(
    form.getByText("No unsaved website content changes.", { exact: true }),
  ).toBeVisible();
  for (const lang of ["bn", "en"]) {
    await page.goto("/" + lang);
    for (const [selector, value] of [
      [".hero img", heroUrl],
      [".category-card.mango img", mangoUrl],
      [".story-image img", expected.story_image],
    ]) {
      const img = page.locator(selector).first();
      await expect(img).toHaveAttribute("src", value);
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    }
    await expect(
      page
        .locator(".hero")
        .getByText(lang === "bn" ? "আপলোড করা ছবি।" : "Uploaded image.", {
          exact: true,
        }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  expect(errors).toEqual([]);
  // Restore the disposable content so subsequent regression cases retain their seeded baseline.
  expect(
    (
      await page.request.post("/api/admin/settings", {
        headers: { Origin: origin },
        data: {
          key: "content",
          value: current,
          expectedContent: (
            await (await page.request.get("/api/catalog")).json()
          ).content,
        },
      })
    ).ok(),
  ).toBeTruthy();
});
