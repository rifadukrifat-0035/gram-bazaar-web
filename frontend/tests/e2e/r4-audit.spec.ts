import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const stage = process.env.R4_CAPTURE_STAGE ?? "audit";
const directory = `/tmp/gram-r4-${stage}`;
const origin = "http://127.0.0.1:4173";

for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`R4 acceptance matrix at ${width}px in Bengali and English`, async ({
    page,
  }, info) => {
    test.skip(
      width < 768 !== (info.project.name === "mobile"),
      "Widths divided across desktop and mobile input projects",
    );
    test.setTimeout(180000);
    await mkdir(directory, { recursive: true });
    await page.setViewportSize({ width, height: 960 });
    await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const lang of ["en", "bn"]) {
      await page.goto(`/${lang}/products/patali`);
      await page
        .getByRole("button", {
          name: lang === "bn" ? "ব্যাগে যোগ করুন" : "Add to bag",
          exact: true,
        })
        .click();
      for (const route of [
        "",
        "category/jaggery",
        "category/mango",
        "shop",
        "search",
        "products/patali",
        "cart",
        "checkout",
        "login",
        "register",
        "account",
        "wishlist",
        "tracking",
        "about",
        "contact",
        "faq",
        "shipping",
        "returns",
        "privacy",
        "terms",
      ]) {
        await page.goto(`/${lang}/${route}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${lang}/${route} overflows at ${width}`,
        ).toBeTruthy();
        await page.screenshot({
          path: `${directory}/${lang}-${width}-${route.replaceAll("/", "-") || "top"}.png`,
          scale: "css",
          animations: "disabled",
        });
        if (!route) {
          expect(
            await page
              .locator(".hero-art")
              .evaluate(
                (frame) =>
                  frame.getBoundingClientRect().bottom -
                  frame.querySelector("img")!.getBoundingClientRect().bottom,
              ),
          ).toBeGreaterThanOrEqual(0);
          for (const control of await page
            .locator(".nav-actions > a:visible, .nav-actions > button:visible")
            .all()) {
            const box = await control.boundingBox();
            expect(box!.width).toBeGreaterThanOrEqual(44);
            expect(box!.height).toBeGreaterThanOrEqual(44);
          }
          await page.locator(".story").scrollIntoViewIfNeeded();
          await page.screenshot({
            path: `${directory}/${lang}-${width}-middle.png`,
            scale: "css",
            animations: "disabled",
          });
          await page.locator("footer").scrollIntoViewIfNeeded();
          await page.screenshot({
            path: `${directory}/${lang}-${width}-footer.png`,
            scale: "css",
            animations: "disabled",
          });
        }
      }
      if (width <= 1024) {
        await page.goto(`/${lang}`);
        await page
          .getByRole("button", {
            name: lang === "bn" ? "মেনু" : "Menu",
            exact: true,
          })
          .click();
        await page.screenshot({
          path: `${directory}/${lang}-${width}-menu.png`,
          scale: "css",
          animations: "disabled",
        });
        await page.keyboard.press("Escape");
      }
    }
    // The administration workspace remains English; Bengali product/CMS fields retain their language.
    expect(
      (
        await page.request.post("/api/auth/login", {
          headers: { Origin: origin },
          data: {
            email: "e2e-admin@example.test",
            password: "E2E-staff-password-2026!",
          },
        })
      ).ok(),
    ).toBeTruthy();
    await page.goto("/admin");
    const nav = page.getByRole("navigation", { name: "Business workspace" });
    if (width <= 768)
      expect((await nav.boundingBox())!.height).toBeLessThan(100);
    for (const tab of [
      "Overview",
      "Products",
      "Orders",
      "Analytics",
      "Settings",
    ]) {
      await nav.getByRole("button", { name: tab, exact: true }).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `Admin ${tab} at ${width}`,
      ).toBeTruthy();
      await page.screenshot({
        path: `${directory}/admin-${width}-${tab.toLowerCase()}.png`,
        scale: "css",
        animations: "disabled",
      });
    }
    expect(errors).toEqual([]);
  });
}

test("R4 motion, font delivery and bounded browser resource evidence", async ({
  page,
}, info) => {
  await mkdir(directory, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("gram-consent", "no");
    (window as any).__r4LayoutShift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as any[])
        if (!entry.hadRecentInput)
          (window as any).__r4LayoutShift += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/bn");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.getAnimations().filter((a) => a.playState === "running")
          .length,
    ),
  ).toBe(0);
  expect(
    await page.evaluate(() =>
      document.fonts.check('400 16px "Hind Siliguri"', "গ্রাম বাজার"),
    ),
  ).toBeTruthy();
  const evidence = await page.evaluate(() => {
    const resources = performance.getEntriesByType(
      "resource",
    ) as PerformanceResourceTiming[];
    return {
      viewport: innerWidth,
      scripts: resources
        .filter((r) => r.initiatorType === "script")
        .map((r) => ({
          path: new URL(r.name).pathname,
          bytes: r.encodedBodySize,
        })),
      fonts: resources
        .filter((r) => r.name.endsWith(".woff2"))
        .map((r) => ({
          path: new URL(r.name).pathname,
          bytes: r.encodedBodySize,
          durationMs: r.duration,
        })),
      externalFontRequests: resources.filter((r) =>
        /fonts\.googleapis|fonts\.gstatic/.test(r.name),
      ).length,
      navigationMs: performance.now(),
      observedLayoutShift: (window as any).__r4LayoutShift,
      runningAnimations: document
        .getAnimations()
        .filter((a) => a.playState === "running").length,
    };
  });
  expect(evidence.fonts.length).toBeGreaterThan(0);
  expect(evidence.externalFontRequests).toBe(0);
  await writeFile(
    `${directory}/resources-${info.project.name}.json`,
    JSON.stringify(evidence, null, 2),
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/en/products/patali");
  const image = page.getByRole("button", {
    name: "Zoom product image",
    exact: true,
  });
  await image.click();
  await expect(image).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await image.evaluate((el) =>
      parseFloat(getComputedStyle(el.querySelector("img")!).transitionDuration),
    ),
  ).toBeLessThan(0.02);
});

test("R4 owner content handles long copy, missing images and empty seasonal collections", async ({
  page,
}, info) => {
  await mkdir(directory, { recursive: true });
  await page.setViewportSize({
    width: info.project.name === "mobile" ? 320 : 1024,
    height: 960,
  });
  const catalog = await (await page.request.get("/api/catalog")).json();
  const headline =
    "রাজশাহীর মৌসুমি ফসলের আয়োজন, বাংলার চিরচেনা ঐতিহ্যের স্বাদ ও আপনজনের জন্য একটুকরো ভালোবাসা";
  // Adversarial presentation fixture only: no saved CMS or business responses are mocked.
  await page.route("**/api/catalog", (route) =>
    route.fulfill({
      json: {
        ...catalog,
        products: [],
        content: {
          ...catalog.content,
          hero_bn: headline,
          hero_en:
            "A seasonal harvest shared across generations, carefully chosen for your everyday pantry and your table.",
          hero_image: "/r4-intentionally-missing.jpg",
        },
      },
    }),
  );
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  for (const lang of ["bn", "en"]) {
    await page.goto(`/${lang}`);
    await expect(page.locator(".hero h1")).toContainText(
      lang === "bn" ? headline : "A seasonal harvest shared",
    );
    await expect(page.locator(".hero").getByRole("status")).toBeVisible();
    await expect(page.locator(".hero .button")).toBeVisible();
    await expect(
      page.locator(".pantry-section").getByRole("status"),
    ).toContainText(
      lang === "bn"
        ? "এখন কোনো পণ্য অর্ডার করা যাচ্ছে না"
        : "No products are currently available to order",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: `${directory}/${lang}-${info.project.name}-missing-long-content.png`,
      fullPage: true,
      scale: "css",
      animations: "disabled",
    });
    await page.goto(`/${lang}/category/mango`);
    await expect(page.locator("article.product")).toHaveCount(0);
    await expect(page.locator(".empty")).toBeVisible();
  }
});

test("R4 real test-order confirmation and authenticated account fit the review widths", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await mkdir(directory, { recursive: true });
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await page.goto("/en/register");
  await page.getByLabel("Name", { exact: true }).fill("R4 Review Customer");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`r4-${info.project.name}-${Date.now()}@example.test`);
  await page.getByLabel(/Password/).fill("R4-Customer-password-2026!");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Welcome, R4 Review Customer/ }),
  ).toBeVisible();
  const widths =
    info.project.name === "mobile" ? [320, 360, 390] : [768, 1024, 1440];
  for (const lang of ["en", "bn"]) {
    await page.goto(`/${lang}/account`);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 960 });
      await page.getByRole("heading", { level: 1 }).scrollIntoViewIfNeeded();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      await page.screenshot({
        path: `${directory}/${lang}-${width}-authenticated-account.png`,
        scale: "css",
        animations: "disabled",
      });
    }
  }
  for (const lang of ["en", "bn"]) {
    await page.goto(`/${lang}/products/patali`);
    await page
      .getByRole("button", {
        name: lang === "bn" ? "ব্যাগে যোগ করুন" : "Add to bag",
        exact: true,
      })
      .click();
    await page.goto(`/${lang}/checkout`);
    await page
      .getByLabel(lang === "bn" ? "পূর্ণ নাম" : "Full name", { exact: true })
      .fill("R4 Review Customer");
    await page
      .getByLabel(lang === "bn" ? "মোবাইল নম্বর" : "Mobile number", {
        exact: true,
      })
      .fill("01700000000");
    await page
      .getByLabel(lang === "bn" ? "জেলা" : "District", { exact: true })
      .fill("Rajshahi");
    await page
      .getByLabel(lang === "bn" ? "উপজেলা / থানা" : "Upazila / thana", {
        exact: true,
      })
      .fill("Boalia");
    await page
      .getByLabel(
        lang === "bn"
          ? "বাড়ি, রাস্তা ও এলাকার ঠিকানা"
          : "House, street & neighbourhood",
        { exact: true },
      )
      .fill("Disposable database test address");
    await page.getByRole("checkbox").check();
    await page
      .getByRole("button", {
        name: lang === "bn" ? "অর্ডার নিশ্চিত করুন" : "Place test order",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", {
        name: lang === "bn" ? "ধন্যবাদ!" : "Thank you!",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator(".token")).toHaveText(/.{40,}/);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 960 });
      await page.getByRole("heading", { level: 1 }).scrollIntoViewIfNeeded();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      await page.screenshot({
        path: `${directory}/${lang}-${width}-confirmation.png`,
        scale: "css",
        animations: "disabled",
      });
    }
  }
});
