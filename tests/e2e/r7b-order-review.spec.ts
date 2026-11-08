import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
const origin = "http://127.0.0.1:4173";
const headers = { Origin: origin };
const captureRoot = "/tmp/gram-bazaar-r7b-20261108/screenshots";
async function login(request: any) {
  expect(
    (
      await request.post("/api/auth/login", {
        headers,
        data: {
          email: "r5c-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
}
async function fixture(request: any) {
  const token = randomUUID() + randomUUID();
  const response = await request.post("/api/orders", {
    headers,
    data: {
      key: randomUUID(),
      token,
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "R7B synthetic customer",
        phone: "01700000000",
        division: "Rajshahi",
        district: "Rajshahi",
        address: "Disposable R7B review address",
      },
      method: "home",
      accepted: true,
    },
  });
  expect(response.ok()).toBeTruthy();
  return { ...(await response.json()), token };
}
async function open(page: any, id: string) {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search orders", exact: true })
    .fill(id);
  await page
    .getByRole("button", { name: "Search orders", exact: true })
    .click();
  await page
    .getByRole("row")
    .filter({ hasText: id })
    .getByRole("button", { name: "Manage" })
    .click();
  return page.getByRole("region", { name: "Order verification", exact: true });
}
async function publicReview(page: any, order: any, value: string, lang = "en") {
  await page.goto("/" + lang + "/tracking");
  await page
    .getByRole("textbox", {
      name: lang === "en" ? "Order reference" : "অর্ডার নম্বর",
      exact: true,
    })
    .fill(order.id);
  await page
    .getByRole("textbox", {
      name: lang === "en" ? "Private tracking code" : "গোপন ট্র্যাকিং কোড",
      exact: true,
    })
    .fill(order.token);
  await page
    .getByRole("button", {
      name: lang === "en" ? "Find my order" : "অর্ডার দেখুন",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: value }),
  ).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain(
    "Private review reason",
  );
}
test("R7B daily queue and keyboard Hold/Resume/Approve keep dispatch and courier booking separate", async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await mkdir(captureRoot, { recursive: true });
  const order = await fixture(page.request);
  await login(page.request);
  let review = await open(page, order.id);
  await expect(
    review.getByRole("button", { name: "Approve order", exact: true }),
  ).toBeDisabled();
  await review
    .getByLabel("Private review reason (required for Hold or Reject)", {
      exact: true,
    })
    .fill("Synthetic private contact verification");
  await review.getByRole("button", { name: "Hold order", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(review.getByRole("status").first()).toContainText(
    "Verification: hold",
  );
  await expect(
    review.getByRole("button", { name: "Move to shipped", exact: true }),
  ).toHaveCount(0);
  await review
    .getByRole("button", { name: "Resume verification", exact: true })
    .click();
  await expect(review.getByRole("status").first()).toContainText(
    "Verification: pending",
  );
  await page
    .getByRole("button", { name: "Today's pending review", exact: true })
    .click();
  const row = page.getByRole("row").filter({ hasText: order.id });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Verification: pending");
  await review
    .getByLabel("Customer and delivery details verified", { exact: true })
    .check();
  await review
    .getByLabel("Product availability and preparation readiness verified", {
      exact: true,
    })
    .check();
  await review
    .getByRole("button", { name: "Approve order", exact: true })
    .click();
  await expect(review.getByRole("status").first()).toContainText(
    "Verification: approved. Dispatch eligible: No",
  );
  for (const status of ["packing", "ready"]) {
    await review
      .getByRole("button", { name: "Move to " + status, exact: true })
      .click();
    await expect(review.getByRole("status").first()).toContainText(
      "Dispatch eligible: " + (status === "ready" ? "Yes" : "No"),
    );
  }
  const details = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  expect(details.payment).toBe("pending");
  expect(details.shipment).toEqual({});
  expect(details.review_history.map((e: any) => e.action)).toEqual([
    "hold",
    "resume",
    "approve",
  ]);
  await review
    .getByText("Private verification history", { exact: true })
    .click();
  await expect(review).toContainText("Synthetic private contact verification");
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Order verification"]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await test.info().attach("r7b-review-ready-" + info.project.name, {
    body: await review.screenshot({
      path: captureRoot + "/" + info.project.name + "-review-ready.png",
    }),
    contentType: "image/png",
  });
  await publicReview(page, order, "Admin verified");
  await publicReview(page, order, "প্রশাসক যাচাই করেছেন", "bn");
});
test("R7B stale browser approval preserves the newer hold and rejection is visible without private reasons", async ({
  page,
  playwright,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await mkdir(captureRoot, { recursive: true });
  const order = await fixture(page.request);
  await login(page.request);
  let review = await open(page, order.id);
  await review
    .getByLabel("Customer and delivery details verified", { exact: true })
    .check();
  await review
    .getByLabel("Product availability and preparation readiness verified", {
      exact: true,
    })
    .check();
  const other = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: headers,
  });
  await login(other);
  try {
    expect(
      (
        await other.post("/api/admin/order", {
          data: {
            id: order.id,
            review: {
              action: "hold",
              expectedRevision: 0,
              reason: "Private concurrent operator decision",
            },
          },
        })
      ).ok(),
    ).toBeTruthy();
    await review
      .getByRole("button", { name: "Approve order", exact: true })
      .click();
    await expect(review.getByRole("alert")).toContainText(
      "Order review changed",
    );
    let current = await (
      await other.get("/api/admin/order?id=" + order.id)
    ).json();
    expect(current.review_status).toBe("hold");
    expect(current.review_history).toHaveLength(1);
    await review
      .getByRole("button", {
        name: "Reload order (discard review draft)",
        exact: true,
      })
      .click();
    await expect(review.getByRole("status").first()).toContainText(
      "Verification: hold",
    );
    await publicReview(page, order, "Verification on hold");
    await page
      .locator(".tracking-page .panel")
      .last()
      .screenshot({
        path: captureRoot + "/" + info.project.name + "-customer-hold-en.png",
      });
    await publicReview(page, order, "যাচাই স্থগিত", "bn");
    await page
      .locator(".tracking-page .panel")
      .last()
      .screenshot({
        path: captureRoot + "/" + info.project.name + "-customer-hold-bn.png",
      });
    review = await open(page, order.id);
    await review
      .getByLabel("Private review reason (required for Hold or Reject)", {
        exact: true,
      })
      .fill("Synthetic private rejection reason");
    await review
      .getByRole("button", { name: "Reject order", exact: true })
      .click();
    await expect(review.getByRole("status").first()).toContainText(
      "Verification: rejected",
    );
    current = await (await other.get("/api/admin/order?id=" + order.id)).json();
    expect(current.status).toBe("cancelled");
    expect(current.payment).toBe("pending");
    expect(current.review_history).toHaveLength(2);
    await publicReview(page, order, "Order rejected");
    await page
      .locator(".tracking-page .panel")
      .last()
      .screenshot({
        path:
          captureRoot + "/" + info.project.name + "-customer-rejected-en.png",
      });
    expect(await page.locator("body").innerText()).not.toContain(
      "Synthetic private rejection reason",
    );
  } finally {
    await other.dispose();
  }
});
