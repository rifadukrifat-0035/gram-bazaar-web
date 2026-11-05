import { test, expect } from "@playwright/test";
const origin = "http://127.0.0.1:4173";
test("two real admin sessions detect stale CMS saves and reconcile only after explicit confirmation", async ({
  page,
  browser,
}) => {
  const second = await browser.newContext();
  const b = await second.newPage();
  const login = async (p: typeof page, admin = false) => {
    expect(
      (
        await p.request.post("/api/auth/login", {
          headers: { Origin: origin },
          data: {
            email: admin ? "e2e-admin@example.test" : "e2e-owner@example.test",
            password: admin
              ? "E2E-staff-password-2026!"
              : "E2E-owner-password-2026!",
          },
        })
      ).ok(),
    ).toBeTruthy();
    await p.goto("/admin");
    await p.getByRole("button", { name: "Settings", exact: true }).click();
  };
  const baseline = (await (await page.request.get("/api/catalog")).json())
    .content;
  try {
    await login(page);
    await login(b, true);
    const formA = page.getByRole("form", {
      name: "Storefront content & translations",
      exact: true,
    });
    const formB = b.getByRole("form", {
      name: "Storefront content & translations",
      exact: true,
    });
    const draftA = "Admin A announcement";
    const draftB = "Admin B announcement";
    await formA
      .getByRole("textbox", { name: "announcement en", exact: true })
      .fill(draftA);
    await formB
      .getByRole("textbox", { name: "announcement en", exact: true })
      .fill(draftB);
    await formA
      .getByRole("button", { name: "Save website content", exact: true })
      .click();
    await expect(
      formA.getByText("Website content saved.", { exact: true }),
    ).toBeVisible();
    const response = b.waitForResponse(
      (r) =>
        r.url().endsWith("/api/admin/settings") &&
        r.request().method() === "POST",
    );
    await formB
      .getByRole("button", { name: "Save website content", exact: true })
      .click();
    expect((await response).status()).toBe(409);
    await expect(
      formB.getByText(/^Conflict: website content changed/),
    ).toBeVisible();
    await expect(
      formB.getByRole("textbox", { name: "announcement en", exact: true }),
    ).toHaveValue(draftB);
    expect(
      (await (await page.request.get("/api/catalog")).json()).content,
    ).toEqual({ ...baseline, announcement_en: draftA });
    await formB
      .getByRole("button", { name: "Reload current server content" })
      .click();
    await formB.getByRole("button", { name: "Keep editing draft" }).click();
    await expect(
      formB.getByRole("textbox", { name: "announcement en", exact: true }),
    ).toHaveValue(draftB);
    await formB
      .getByRole("button", { name: "Reload current server content" })
      .click();
    await formB
      .getByRole("button", { name: "Discard local draft and reload" })
      .click();
    await expect(
      formB.getByRole("textbox", { name: "announcement en", exact: true }),
    ).toHaveValue(draftA);
    await formB
      .getByRole("textbox", { name: "announcement en", exact: true })
      .fill(draftB);
    await formB
      .getByRole("button", { name: "Save website content", exact: true })
      .click();
    await expect(
      formB.getByText("Website content saved.", { exact: true }),
    ).toBeVisible();
    expect(
      (await (await page.request.get("/api/catalog")).json()).content,
    ).toEqual({ ...baseline, announcement_en: draftB });
  } finally {
    const current = (await (await page.request.get("/api/catalog")).json())
      .content;
    expect(
      (
        await page.request.post("/api/admin/settings", {
          headers: { Origin: origin },
          data: { key: "content", value: baseline, expectedContent: current },
        })
      ).ok(),
    ).toBeTruthy();
    await second.close();
  }
});
