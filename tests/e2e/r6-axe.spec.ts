import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
// Automated WCAG checks complement retained keyboard/viewport tests; no claim of
// assistive-technology or whole-site certification. No excluded rules/elements.
for (const lang of ["bn", "en"] as const) {
  test(`R6F measured ${lang} public, purchase and identity accessibility`, async ({
    page,
  }, info) => {
    await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
    for (const path of [
      "",
      "shop",
      "products/patali",
      "cart",
      "checkout",
      "account",
      ...(lang === "en" ? ["/admin"] : []),
    ]) {
      const url = path.startsWith("/")
        ? path
        : `/${lang}${path ? "/" + path : ""}`;
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      const findings = result.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.map((n) => n.target),
      }));
      await info.attach(`axe-${lang}-${path.replaceAll("/", "-") || "home"}`, {
        body: Buffer.from(
          JSON.stringify({
            path: url,
            findings,
            incompleteRules: result.incomplete.map((v) => v.id),
          }),
        ),
        contentType: "application/json",
      });
      expect(findings, `${url}: automated WCAG findings`).toEqual([]);
    }
  });
}
