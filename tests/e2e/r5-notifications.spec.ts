import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
const origin = "http://127.0.0.1:4173";
test("R5D actual order events filter acknowledge and preview without sending messages", async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const response = await page.request.post("/api/orders", {
    headers: { Origin: origin },
    data: {
      key: randomUUID(),
      token: randomUUID() + randomUUID(),
      locale: "bn",
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "R5 notifications customer",
        phone: "01700000000",
        division: "Rajshahi",
        district: "Rajshahi",
        address: "Disposable notifications test address",
      },
      method: "home",
      accepted: true,
    },
  });
  expect(response.ok()).toBeTruthy();
  const order = await response.json();
  expect(
    (
      await page.request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: {
          email: "r5d-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/admin");
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Recorded business events",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Channel", exact: true })
    .selectOption("sms");
  await page
    .getByRole("combobox", { name: "Event", exact: true })
    .selectOption("received");
  const row = page.getByRole("row").filter({ hasText: order.id });
  await expect(row).toContainText("disabled");
  await expect(row).toContainText("0 attempts");
  await expect(row).not.toContainText("01700000000");
  await row.getByRole("button", { name: "Acknowledge", exact: true }).click();
  await expect(
    row.getByRole("button", { name: "Acknowledged", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Template language", exact: true })
    .selectOption("bn");
  await row
    .getByRole("button", { name: "Preview template", exact: true })
    .click();
  await expect(page.locator('[lang="bn"][role="status"]')).toContainText(
    order.id,
  );
  await expect(page.locator('[lang="bn"][role="status"]')).toContainText(
    "অর্ডার গ্রহণ",
  );
  await page
    .getByRole("combobox", { name: "Template language", exact: true })
    .selectOption("en");
  await row
    .getByRole("button", { name: "Preview template", exact: true })
    .click();
  await expect(page.locator('[lang="en"][role="status"]')).toContainText(
    "Order received",
  );
  // Delay an old-language response to prove it cannot replace the new selection.
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/admin/notifications/preview?**", async (route) => {
    await held;
    await route.fulfill({ json: { message: "STALE_ENGLISH_PREVIEW" } });
  });
  const pending = page.waitForRequest("**/api/admin/notifications/preview?**");
  await row
    .getByRole("button", { name: "Preview template", exact: true })
    .click();
  await pending;
  await page
    .getByRole("combobox", { name: "Template language", exact: true })
    .selectOption("bn");
  const finished = page.waitForResponse(
    "**/api/admin/notifications/preview?**",
  );
  release();
  await finished;
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await expect(
    page.getByText("STALE_ENGLISH_PREVIEW", { exact: true }),
  ).toHaveCount(0);
  await page.unroute("**/api/admin/notifications/preview?**");
  await page
    .getByRole("button", { name: "Run internal-only worker", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Internal-only worker:" }),
  ).toContainText("External delivery remains OFF");
  await mkdir("/tmp/gram-r5-D", { recursive: true });
  await page.screenshot({
    path: `/tmp/gram-r5-D/${info.project.name}-notifications.png`,
    fullPage: true,
    animations: "disabled",
  });
  await row.getByRole("button", { name: "Open order", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: order.id, exact: true }),
  ).toBeVisible();
});
