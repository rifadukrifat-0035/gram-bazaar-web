import { test, expect } from "@playwright/test";
import { totpCode } from "../../lib/mfa";

test("real privileged enrollment requires password, owner invite and TOTP before any admin access", async ({ page }) => {
  await page.goto("/admin");
  await page.getByLabel("Email").fill("e2e-owner@example.test");
  await page.getByLabel("Password").fill("E2E-owner-password-2026!");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page.getByRole("heading", { name: "Protect your staff account" })).toBeVisible();
  const premature = await page.request.get("/api/admin/products");
  expect(premature.status()).toBe(403);
  expect((await page.request.get("/api/admin/security/mfa-retirement")).status()).toBe(403);
  await page.getByLabel("Enrollment invitation").fill("R6-local-owner-invitation-NEVER-PRODUCTION-2026");
  await page.getByRole("button", { name: "Start secure enrollment" }).click();
  const key = page.locator(".admin-login code").first();
  await expect(key).toHaveText(/^[A-Z2-7]{32}$/);
  const secret = (await key.textContent())!;
  await page.getByLabel(/Verification code/).fill(totpCode(secret));
  await page.getByRole("button", { name: "Activate verification" }).click();
  await expect(page.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible();
  const recovery = (await page.getByRole("list", { name: "One-time recovery codes" })
    .locator("code").first().textContent())!;
  expect(recovery).toMatch(/^[A-Z2-7]{8}(?:-[A-Z2-7]{8}){3}$/);
  await page.getByRole("button", { name: "I have securely saved the codes" }).click();
  await expect(page.getByRole("heading", { name: "Your business, at a glance." })).toBeVisible();
  const retirement=await page.request.get("/api/admin/security/mfa-retirement");
  expect(retirement.status()).toBe(200);
  const snapshot=await retirement.json();
  expect(snapshot.coverage).toBe("complete");
  expect(snapshot.eligibleSnapshot).toBe(true);
  expect(snapshot.counts.recoveryCodes).toBe(10);
  expect(JSON.stringify(snapshot)).not.toContain(secret);
  await page.getByRole("button", { name: /Sign-in sessions/ }).click();
  await expect(page.getByRole("list", { name: "Your active sessions" })).toContainText("MFA");
  const safeguards=page.getByRole("region",{name:"Owner recovery review"});
  await safeguards.locator("summary").click();
  await safeguards.getByRole("button",{name:/Review recovery safeguards/}).click();
  await expect(safeguards.getByRole("status")).toContainText("Credential snapshot checked");
  await expect(safeguards.getByRole("status")).toContainText("does not authorize key retirement or account recovery");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign in securely" })).toBeVisible();

  // A recovery code is a true second factor, and is unusable on replay.
  await page.getByLabel("Email").fill("e2e-owner@example.test");
  await page.getByLabel("Password").fill("E2E-owner-password-2026!");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page.getByRole("heading", { name: "Second-factor verification" })).toBeVisible();
  await page.getByLabel(/Verification code/).fill(recovery);
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your business, at a glance." })).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByLabel("Email").fill("e2e-owner@example.test");
  await page.getByLabel("Password").fill("E2E-owner-password-2026!");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await page.getByLabel(/Verification code/).fill(recovery);
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page.locator('.admin-login [role="alert"]')).toContainText("Invalid verification code");
});
