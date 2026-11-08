import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
const origin = "http://127.0.0.1:4173";
async function login(request: any) {
  expect(
    (
      await request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: {
          email: "r5c-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
}
test("R5C merchant zones save and checkout uses the same destination charges", async ({
  page,
  playwright,
}, info) => {
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await login(page.request);
  const admin = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
  });
  await login(admin);
  const original = (await (await admin.get("/api/catalog")).json()).shipping;
  try {
    await page.goto("/admin");
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const form = page.getByRole("form", {
      name: "Delivery configuration",
      exact: true,
    });
    await form
      .getByRole("button", { name: "Add delivery zone", exact: true })
      .click();
    const zone = form.getByRole("group", {
      name: "Delivery zone 1",
      exact: true,
    });
    await zone
      .getByLabel("Zone name (English)", { exact: true })
      .fill("Dhaka merchant zone");
    await zone
      .getByLabel("Zone name (Bengali)", { exact: true })
      .fill("ঢাকা ডেলিভারি এলাকা");
    await zone
      .getByRole("textbox", {
        name: "District aliases, one per line",
        exact: true,
      })
      .fill("Dhaka\nঢাকা");
    await zone
      .getByRole("checkbox", { name: "Override home rates", exact: true })
      .check();
    await zone.getByLabel("Zone first kg (BDT)", { exact: true }).fill("99");
    await form
      .getByRole("checkbox", {
        name: "Allow destinations outside configured zones using default rates",
        exact: true,
      })
      .uncheck();
    await form
      .getByRole("button", { name: "Save delivery settings", exact: true })
      .click();
    await expect(form.getByRole("status")).toContainText(
      "Delivery settings saved",
    );
    await mkdir("/tmp/gram-r5-C", { recursive: true });
    await zone.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `/tmp/gram-r5-C/${info.project.name}-zones.png`,
      scale: "css",
      animations: "disabled",
    });
    await page.goto("/en/products/patali");
    await page.getByRole("button", { name: "Add to bag", exact: true }).click();
    await page.goto("/en/checkout");
    await page.getByLabel("District", { exact: true }).fill("Dhaka");
    await expect(page.locator(".checkout-grid aside")).toContainText("৳99");
    await expect(
      page.getByRole("button", { name: "Place test order", exact: true }),
    ).toBeEnabled();
    await page
      .getByLabel("District", { exact: true })
      .fill("Unlisted destination");
    await expect(
      page.getByText(
        "Destination is not supported by the configured delivery zones",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Place test order", exact: true }),
    ).toBeDisabled();
  } finally {
    const current = (await (await admin.get("/api/catalog")).json()).shipping;
    expect(
      (
        await admin.post("/api/admin/settings", {
          data: {
            key: "shipping",
            value: {
              ...original,
              zones: original.zones ?? [],
              allowUnlisted: original.allowUnlisted ?? true,
            },
            expectedShipping: current,
          },
        })
      ).ok(),
    ).toBeTruthy();
    await admin.dispose();
  }
});
test("R5C manual courier history and dispatch keep private notes and COD state separate", async ({
  page,
}, info) => {
  const token = randomUUID() + randomUUID();
  const created = await page.request.post("/api/orders", {
    headers: { Origin: origin },
    data: {
      key: randomUUID(),
      token,
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "R5 courier customer",
        phone: "01700000000",
        division: "Rajshahi",
        district: "Rajshahi",
        address: "Disposable courier test address",
      },
      method: "home",
      accepted: true,
    },
  });
  expect(created.ok()).toBeTruthy();
  const order = await created.json();
  await login(page.request);
  const openOrder = async () => {
    await page.goto("/admin");
    await page.getByRole("button", { name: "Orders", exact: true }).click();
    await page
      .getByRole("row")
      .filter({ hasText: order.id })
      .getByRole("button", { name: "Manage" })
      .click();
  };
  for (const status of ["confirmed", "packing", "ready"]) {
    const current = await (
      await page.request.get("/api/admin/order?id=" + order.id)
    ).json();
    expect(
      (
        await page.request.post("/api/admin/order", {
          headers: { Origin: origin },
          data: {
            id: order.id,
            ...(status === "confirmed"
              ? {
                  review: {
                    action: "approve",
                    expectedRevision: current.review_revision,
                    checks: { contactVerified: true, productsReady: true },
                  },
                }
              : { status, expectedRevision: current.review_revision }),
          },
        })
      ).ok(),
    ).toBeTruthy();
  }
  await openOrder();
  const form = page.getByRole("form", {
    name: "Manual shipment details",
    exact: true,
  });
  const reference = "R5-MANUAL-" + randomUUID();
  await form
    .getByLabel("Courier name", { exact: true })
    .fill("Recorded manual courier");
  await form.getByLabel("Tracking reference", { exact: true }).fill(reference);
  await form
    .getByLabel("Actual courier cost (BDT)", { exact: true })
    .fill("125.50");
  await form
    .getByRole("checkbox", {
      name: "Actual cost has been verified and recorded",
      exact: true,
    })
    .check();
  await form
    .getByLabel("Private delivery notes", { exact: true })
    .fill("Internal handling instructions only");
  await form
    .getByRole("button", { name: "Save shipment", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Manual shipment recorded" }),
  ).toBeVisible();
  for (const status of ["shipped"])
    expect(
      (
        await page.request.post("/api/admin/order", {
          headers: { Origin: origin },
          data: {
            id: order.id,
            status,
            expectedRevision: (
              await (
                await page.request.get("/api/admin/order?id=" + order.id)
              ).json()
            ).review_revision,
          },
        })
      ).ok(),
    ).toBeTruthy();
  await openOrder();
  await form
    .getByRole("combobox", { name: "Shipment status", exact: true })
    .selectOption("dispatched");
  await form
    .getByRole("button", { name: "Save shipment", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Manual shipment recorded" }),
  ).toBeVisible();
  await page.getByText("Recorded shipment history", { exact: true }).click();
  await expect(page.locator(".shipment-event").first()).toContainText(
    reference,
  );
  const stored = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  expect(stored.shipment.cost).toBe(12550);
  expect(stored.payment).toBe("pending");
  expect(stored.shipmentEvents).toHaveLength(2);
  const publicOrder = await (
    await page.request.post("/api/track", {
      headers: { Origin: origin },
      data: { id: order.id, token },
    })
  ).json();
  expect(publicOrder.shipment.reference).toBe(reference);
  expect(publicOrder.shipment.cost).toBeUndefined();
  expect(publicOrder.shipment.notes).toBeUndefined();
  await mkdir("/tmp/gram-r5-C", { recursive: true });
  await page.locator(".shipment-event").first().scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `/tmp/gram-r5-C/${info.project.name}-manual-shipment.png`,
    scale: "css",
    animations: "disabled",
  });
});
