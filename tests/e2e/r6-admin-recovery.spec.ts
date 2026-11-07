import { test, expect } from "@playwright/test";
test("R6 admin identity loading is announced and a failed lookup can be retried without bypassing login", async ({
  page,
}) => {
  let release!: () => void, seen!: () => void;
  const held = new Promise<void>((resolve) => {
      release = resolve;
    }),
    requested = new Promise<void>((resolve) => {
      seen = resolve;
    });
  await page.route("**/api/auth/me", async (route) => {
    seen();
    await held;
    await route.fulfill({
      status: 503,
      json: { error: "Synthetic identity availability failure" },
    });
  });
  try {
    await page.goto("/admin");
    await requested;
    await expect(page.getByRole("status")).toContainText(
      "Loading administration",
    );
    release();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Synthetic identity availability failure" }),
    ).toBeVisible();
    await page.unroute("**/api/auth/me");
    await page.getByRole("button", { name: /^Retry/ }).click();
    await expect(
      page.getByRole("button", { name: "Sign in securely" }),
    ).toBeVisible();
    expect((await page.request.get("/api/admin/overview")).status()).toBe(403);
  } finally {
    release();
  }
});
