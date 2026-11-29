import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { advanceOrder } from "./order-review-actions";
const headers = { Origin: "http://127.0.0.1:4173" };
for (const lang of ["en", "bn"])
  test(`R7D ${lang} real private tracking, review history, keyboard, errors and accessible progress`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
    const token = randomUUID() + randomUUID();
    const response = await page.request.post("/api/orders", {
      headers,
      data: {
        key: randomUUID(),
        token,
        items: [{ id: "patali", weight: 500, quantity: 1 }],
        customer: {
          name: "Synthetic tracking",
          phone: "01700000000",
          division: "Rajshahi",
          district: "Rajshahi",
          address: "Disposable tracking address",
        },
        method: "home",
        accepted: true,
      },
    });
    expect(response.status()).toBe(201);
    const order = await response.json();
    expect(
      (
        await page.request.post("/api/auth/login", {
          headers,
          data: {
            email: "e2e-admin@example.test",
            password: "E2E-staff-password-2026!",
          },
        })
      ).ok(),
    ).toBeTruthy();
    expect(
      (
        await page.request.post("/api/admin/order", {
          headers,
          data: {
            id: order.id,
            review: {
              action: "hold",
              expectedRevision: 0,
              reason: "PRIVATE synthetic review reason",
            },
          },
        })
      ).ok(),
    ).toBeTruthy();
    await page.goto(`/${lang}/tracking`);
    const reference = page.getByLabel(
        lang === "en" ? "Order reference" : "অর্ডার নম্বর",
        { exact: true },
      ),
      code = page.getByLabel(
        lang === "en" ? "Private tracking code" : "গোপন ট্র্যাকিং কোড",
        { exact: true },
      ),
      submit = page.getByRole("button", {
        name: lang === "en" ? "Find my order" : "অর্ডার দেখুন",
        exact: true,
      });
    await reference.fill(order.id);
    await code.fill("wrong");
    await submit.click();
    await expect(
      page.locator(".tracking-page form").getByRole("alert"),
    ).toContainText(lang === "en" ? "Order not found" : "অর্ডার পাওয়া যায়নি");
    await code.fill(token);
    await submit.focus();
    await page.keyboard.press("Enter");
    const progress = page.getByRole("region", {
      name:
        lang === "en" ? "Recorded order progress" : "অর্ডারের নথিভুক্ত অগ্রগতি",
    });
    await expect(progress).toContainText(
      lang === "en" ? "Verification on hold" : "যাচাই স্থগিত",
    );
    await expect(progress).toContainText(
      lang === "en" ? "Internal store update" : "দোকানের অভ্যন্তরীণ আপডেট",
    );
    await expect(progress.locator("time").first()).toHaveAttribute(
      "datetime",
      /T/,
    );
    await expect(progress.locator('[aria-current="step"]')).toHaveCount(1);
    await expect(page.locator("body")).not.toContainText(
      "PRIVATE synthetic review reason",
    );
    await expect(page.locator("body")).not.toContainText(token);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (
        await page.request.post("/api/admin/order", {
          headers,
          data: {
            id: order.id,
            review: { action: "resume", expectedRevision: 1 },
          },
        })
      ).ok(),
    ).toBeTruthy();
    for (const status of ["confirmed", "packing", "ready"])
      await advanceOrder(page.request, order.id, status);
    await submit.click();
    await expect(progress).toContainText(
      lang === "en" ? "Admin approved" : "অ্যাডমিন অনুমোদিত",
    );
    await expect(progress).toContainText(
      lang === "en" ? "Ready for dispatch" : "পাঠানোর জন্য প্রস্তুত",
    );
    let detail = await (
      await page.request.get("/api/admin/order?id=" + order.id)
    ).json();
    expect(
      (
        await page.request.post("/api/admin/dispatch/book", {
          headers,
          data: {
            orderId: order.id,
            provider: "manual",
            mode: "manual",
            expectedRevision: detail.review_revision,
            idempotencyKey: randomUUID(),
          },
        })
      ).ok(),
    ).toBeTruthy();
    detail = await (
      await page.request.get("/api/admin/order?id=" + order.id)
    ).json();
    expect(
      (
        await page.request.post("/api/admin/dispatch/reconcile", {
          headers,
          data: {
            orderId: order.id,
            bookingId: detail.courierBooking.id,
            action: "mark_unknown",
            reason: "PRIVATE external outcome uncertain",
            expectedRevision: detail.review_revision,
            idempotencyKey: randomUUID(),
          },
        })
      ).ok(),
    ).toBeTruthy();
    await submit.click();
    await expect(progress).toContainText(
      lang === "en" ? "Booking outcome unknown" : "বুকিংয়ের ফল জানা যায়নি",
    );
    await expect(progress).not.toContainText(
      lang === "en" ? "Handed to courier" : "কুরিয়ারে দেওয়া হয়েছে",
    );
    await expect(page.locator("body")).not.toContainText("PRIVATE external");
    await reference.fill("GB-NOT-THIS-ORDER");
    await expect(progress).toHaveCount(0);
  });
test("R7D pending lookup prevents duplicate submit and ignores a stale response after input changes", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("gram-last-order", JSON.stringify({ id: 123 }));
  });
  await page.goto("/en/tracking");
  let release!: () => void;
  const barrier = new Promise<void>((r) => {
    release = r;
  });
  let count = 0;
  await page.route("**/api/track", async (route) => {
    count++;
    await barrier;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "GB-STALE",
        total: 500,
        payment: "pending",
        review_status: "pending",
        history: [],
        shipment: {},
        tracking: { events: [], updatedAt: null, live: false },
      }),
    });
  });
  const button = page.getByRole("button", {
    name: "Find my order",
    exact: true,
  });
  await expect(button).toBeDisabled();
  await page.getByLabel("Order reference", { exact: true }).fill("GB-STALE");
  await expect(button).toBeDisabled();
  await page
    .getByLabel("Private tracking code", { exact: true })
    .fill("synthetic-code");
  await expect(button).toBeEnabled();
  await button.click();
  await expect(button).toBeDisabled();
  await expect(
    page.getByRole("status").filter({ hasText: "Looking up your order" }),
  ).toBeVisible();
  await page.getByLabel("Order reference", { exact: true }).fill("GB-NEW");
  release();
  await expect(button).toBeEnabled();
  await expect(
    page.getByRole("heading", { name: "GB-STALE", exact: true }),
  ).toHaveCount(0);
  expect(count).toBe(1);
});
test("R7D authenticated customer opens the same private order timeline in account history", async ({
  page,
}) => {
  const registered = await page.request.post("/api/auth/register", {
    headers,
    data: {
      email: "r7d-" + randomUUID() + "@example.test",
      password: "Synthetic-tracking-password!",
      name: "Synthetic tracking account",
    },
  });
  expect(registered.status()).toBe(200);
  const created = await page.request.post("/api/orders", {
    headers,
    data: {
      key: randomUUID(),
      token: randomUUID() + randomUUID(),
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "Synthetic account",
        phone: "01700000000",
        division: "Rajshahi",
        district: "Rajshahi",
        address: "Disposable account address",
      },
      method: "home",
      accepted: true,
    },
  });
  expect(created.status()).toBe(201);
  const o = await created.json();
  await page.goto("/en/account");
  const panel = page.locator("details").filter({ hasText: o.id });
  await panel.locator("summary").click();
  await expect(
    panel.getByRole("region", { name: "Recorded order progress" }),
  ).toContainText("Order received");
  await expect(panel).toContainText("Live courier tracking is not connected");
});
