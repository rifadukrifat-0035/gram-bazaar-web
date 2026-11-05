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
      path: `/tmp/gram-r4-${stage}/${lang}-${width}-home.png`,
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
});
