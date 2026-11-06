import { test, expect } from "@playwright/test";

// Focused R6F keyboard and semantic checks, not a WCAG certification.
// Both locales and actual native dialog behavior run against isolated PGlite.
for (const lang of ["en","bn"] as const) {
  test("R6F " + lang + " skip link and native bag dialog support keyboard navigation", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("gram-consent","no"));
    await page.goto("/" + lang);
    const skip = page.getByRole("link", {
      name: lang==="en" ? "Skip to content" : "মূল বিষয়ে যান",
    });
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    const bagButton = page.getByRole("button",{
      name:lang==="en"?"Open shopping bag":"ব্যাগ খুলুন",
    });
    await bagButton.focus();
    await page.keyboard.press("Enter");
    const drawer=page.getByRole("dialog",{
      name:lang==="en"?"Shopping bag":"কেনাকাটার ব্যাগ",
    });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("button",{
      name:lang==="en"?"Close bag":"ব্যাগ বন্ধ করুন",
    })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(bagButton).toBeFocused();
  });
  test("R6F " + lang + " mobile navigation exposes state, returns focus on Escape", async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(() => localStorage.setItem("gram-consent","no"));
    await page.goto("/" + lang);
    const toggle=page.getByRole("button",{name:lang==="en"?"Menu":"মেনু",exact:true});
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded","true");
    const navigation=page.getByRole("navigation",{
      name:lang==="en"?"Primary navigation":"প্রধান নেভিগেশন",
    });
    await expect(navigation.getByRole("link",{
      name:lang==="en"?"Home":"হোম",exact:true,
    })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded","false");
    await expect(toggle).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
