import { test, expect } from "@playwright/test";
test("R6E real catalogue metadata stays localized, private and noindex", async ({
  page,
  request,
}) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const catalog = await (await request.get("/api/catalog")).json();
  const product = catalog.products.find((p: any) => p.id === "patali");
  for (const lang of ["bn", "en"]) {
    await page.goto(`/${lang}/products/patali`);
    await expect(page).toHaveTitle(new RegExp(product[lang]));
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
      "content",
      /noindex/,
    );
    await page.goto(
      `/${lang}/account?email=PRIVATE-METADATA-CANARY&token=PRIVATE-METADATA-CANARY`,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(
      0,
    );
    expect(await page.title()).not.toContain("PRIVATE-METADATA-CANARY");
    const metadata = await page
      .locator("meta")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute("content")).join(" "),
      );
    expect(metadata).not.toContain("PRIVATE-METADATA-CANARY");
  }
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /");
});
