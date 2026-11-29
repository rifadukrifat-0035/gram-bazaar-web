import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// W00-A11Y-01: evidence capture for a single existing gallery. No waivers,
// exclusions, production data, theme changes or accessibility-gate relaxation.
for (const locale of ["bn", "en"] as const) {
  test(`product-gallery has readable text contrast in ${locale}`, async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
    const path = `/${locale}/products/patali`;
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("group", {
      name: locale === "bn" ? "পণ্যের ছবির গ্যালারি" : "Product image gallery",
      exact: true,
    })).toBeVisible();

    const computed = await page.evaluate(() => {
      const selectors = [
        ".product-gallery",
        ".gallery-caption",
        ".gallery-caption > span",
        ".product-gallery > small",
      ];
      return selectors.map((selector) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return { selector, missing: true };
        const cs = getComputedStyle(element);
        const ancestors: Array<{ tag: string; className: string; opacity: string; backgroundColor: string }> = [];
        let parent: HTMLElement | null = element;
        while (parent && ancestors.length < 7) {
          const style = getComputedStyle(parent);
          ancestors.push({
            tag: parent.tagName.toLowerCase(),
            className: parent.className,
            opacity: style.opacity,
            backgroundColor: style.backgroundColor,
          });
          parent = parent.parentElement;
        }
        return {
          selector,
          text: element.textContent?.trim().slice(0, 80),
          color: cs.color,
          backgroundColor: cs.backgroundColor,
          opacity: cs.opacity,
          fontSize: cs.fontSize,
          fontWeight: cs.fontWeight,
          visibility: cs.visibility,
          ancestors,
        };
      });
    });

    const axe = await new AxeBuilder({ page })
      .include(".product-gallery")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    const violations = axe.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        failureSummary: node.failureSummary,
        checks: [...node.any, ...node.all, ...node.none].map((check) => ({
          id: check.id,
          message: check.message,
          data: check.data,
        })),
      })),
    }));
    const evidence = { path, device: info.project.name, computed, violations, incomplete: axe.incomplete.map((item) => item.id) };
    await info.attach(`gallery-a11y-${locale}-${info.project.name}`, {
      body: Buffer.from(JSON.stringify(evidence, null, 2)),
      contentType: "application/json",
    });
    console.log("GALLERY_A11Y_DIAGNOSTIC=" + JSON.stringify(evidence));
    expect(computed.some((item) => "missing" in item && item.missing)).toBe(false);
    expect(violations, `${path}: product-gallery Axe violations`).toEqual([]);
    expect(evidence.incomplete).not.toContain("aria-prohibited-attr");
  });
}
