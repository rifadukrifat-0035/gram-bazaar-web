import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
const origin = "http://127.0.0.1:4173";
test("R5F guest discovery to authenticated hub COD tracking and Bengali reorder", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await page.goto("/en/category/jaggery");
  const search = page.getByRole("combobox", {
    name: "Search products",
    exact: true,
  });
  await search.fill("Patali");
  await page
    .getByRole("link", { name: "Patali date palm jaggery", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page.goto("/en/register");
  await page.getByLabel("Name", { exact: true }).fill("R5 integrated customer");
  await page
    .getByLabel("Email", { exact: true })
    .fill("r5-f-" + randomUUID() + "@example.test");
  await page.getByLabel(/Password/).fill("R5-integrated-password-2026!");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Welcome, R5 integrated customer",
      exact: true,
    }),
  ).toBeVisible();
  await expect
    .poll(async () => {
      const d = await (
        await page.request.get("/api/account/cart?versioned=1")
      ).json();
      return d.items.length;
    })
    .toBe(1);
  await page
    .getByPlaceholder("New address")
    .fill("Integrated saved address, Rajshahi");
  await page.getByRole("button", { name: "Save address", exact: true }).click();
  await expect(
    page.getByText("Integrated saved address, Rajshahi", { exact: true }),
  ).toBeVisible();
  await page.goto("/en/checkout");
  await page
    .getByRole("combobox", { name: "Use a saved address", exact: true })
    .selectOption({ label: "Integrated saved address, Rajshahi" });
  await page
    .getByLabel("Full name", { exact: true })
    .fill("R5 integrated customer");
  await page.getByLabel("Mobile number", { exact: true }).fill("01900000000");
  await page.getByLabel("District", { exact: true }).fill("Rajshahi");
  await page.getByLabel("Upazila / thana", { exact: true }).fill("Boalia");
  await page.getByRole("button", { name: "Hub pickup", exact: true }).click();
  const catalog = await (await page.request.get("/api/catalog")).json();
  await page
    .getByRole("combobox", { name: "Pickup hub (demo)", exact: true })
    .selectOption(catalog.shipping.hubs[0]);
  const expectedTotal =
    catalog.products.find((p: any) => p.id === "patali").price / 2 +
    catalog.shipping.hub.base;
  await expect(page.locator(".checkout-grid aside")).toContainText(
    "৳" + (expectedTotal / 100).toLocaleString("en-BD"),
  );
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Place test order", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Thank you!", exact: true }),
  ).toBeVisible();
  const id = (await page.locator("h2").textContent())!;
  const token = (await page.locator(".token").textContent())!;
  const tracked = await page.request.post("/api/track", {
    headers: { Origin: origin },
    data: { id, token },
  });
  expect(tracked.ok()).toBeTruthy();
  const record = await tracked.json();
  expect(record.method).toBe("hub");
  expect(record.total).toBe(expectedTotal);
  expect(record.payment).toBe("pending");
  await page.goto("/en/tracking");
  await page
    .getByRole("button", { name: "Find my order", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: id, exact: true }),
  ).toBeVisible();
  await page.goto("/bn/account");
  const history = page.locator("details.panel").filter({ hasText: id });
  await history.locator("summary").click();
  await history
    .getByRole("button", { name: "আবার কিনুন", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "বর্তমান দাম অনুযায়ী" }),
  ).toBeVisible();
});
test("R5F six widths preserve bilingual shopping and usable operational regions", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mkdir("/tmp/gram-r5-F", { recursive: true });
  const fits = async () => {
    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
    }));
    expect(
      dimensions.document,
      `Document overflow at ${dimensions.viewport}px on ${await page.title()}`,
    ).toBeLessThanOrEqual(dimensions.viewport);
  };
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const lang of ["bn", "en"]) {
      await page.goto("/" + lang + "/products/patali");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await fits();
      await page.screenshot({
        path: `/tmp/gram-r5-F/${info.project.name}-${lang}-${width}-product.png`,
        scale: "css",
        animations: "disabled",
      });
    }
  }
  expect(
    (
      await page.request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: {
          email: "r5f-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/admin");
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const tab of [
      "Orders",
      "Inventory",
      "Notifications",
      "Customers",
      "Reports",
    ]) {
      await page.getByRole("button", { name: tab, exact: true }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: tab, exact: true }),
      ).toBeVisible();
      await fits();
      if (tab === "Notifications") {
        await expect(
          page.getByRole("region", {
            name: "Notification events",
            exact: true,
          }),
        ).toHaveAttribute("tabindex", "0");
      }
      await page.screenshot({
        path: `/tmp/gram-r5-F/${info.project.name}-${width}-${tab}.png`,
        scale: "css",
        animations: "disabled",
      });
    }
  }
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() => document.activeElement?.tagName !== "BODY"),
  ).toBeTruthy();
});

test("R5F merchant records a failed delivery, quarantines a received return and reviews truthful costs/events", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  expect(
    (
      await page.request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: {
          email: "r5f-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
  const products = await (await page.request.get("/api/admin/products")).json(),
    before = products.find((p: any) => p.id === "patali");
  const created = await page.request.post("/api/orders", {
    headers: { Origin: origin },
    data: {
      key: randomUUID(),
      token: randomUUID() + randomUUID(),
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "R5 returned parcel",
        phone: "01900000000",
        division: "Rajshahi",
        district: "Rajshahi",
        address: "Disposable returned parcel address",
      },
      method: "home",
      accepted: true,
    },
  });
  expect(created.ok()).toBeTruthy();
  const order = await created.json();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search orders", exact: true })
    .fill(order.id);
  await page
    .getByRole("button", { name: "Search orders", exact: true })
    .click();
  const open = async () => {
    await page
      .getByRole("row")
      .filter({ hasText: order.id })
      .getByRole("button", { name: /Manage/ })
      .click();
    await expect(
      page.getByRole("heading", { name: order.id, exact: true }),
    ).toBeVisible();
  };
  for (const state of ["confirmed", "packing", "ready"]) {
    await open();
    await page
      .getByRole("button", { name: "Move to " + state, exact: true })
      .click();
    await expect(
      page.getByRole("row").filter({ hasText: order.id }),
    ).toContainText(state);
  }
  await open();
  const shipment = page.getByRole("form", {
    name: "Manual shipment details",
    exact: true,
  });
  await shipment
    .getByLabel("Courier name", { exact: true })
    .fill("Externally arranged courier");
  await shipment
    .getByLabel("Tracking reference", { exact: true })
    .fill("MANUAL-RETURN-" + randomUUID());
  await shipment
    .getByLabel("Actual courier cost (BDT)", { exact: true })
    .fill("49");
  await shipment
    .getByRole("checkbox", {
      name: "Actual cost has been verified and recorded",
      exact: true,
    })
    .check();
  await shipment
    .getByRole("button", { name: "Save shipment", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Manual shipment recorded" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  for (const state of ["shipped", "failed", "returned"]) {
    await open();
    await page
      .getByRole("button", { name: "Move to " + state, exact: true })
      .click();
    await expect(
      page.getByRole("row").filter({ hasText: order.id }),
    ).toContainText(state);
  }
  const detail = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  expect(detail.payment).toBe("pending");
  expect(detail.shipment.cost).toBe(4900);
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  const adjustment = page.getByRole("form", {
    name: "Record inventory adjustment",
    exact: true,
  });
  await adjustment
    .getByRole("combobox", { name: "Product", exact: true })
    .selectOption("patali");
  await adjustment
    .getByRole("combobox", { name: "Movement reason", exact: true })
    .selectOption("return_quarantine");
  await adjustment.getByLabel("Weight (kg)", { exact: true }).fill("0.5");
  await adjustment
    .getByLabel("Returned order reference (required for a received return)", {
      exact: true,
    })
    .fill(order.id);
  await adjustment
    .getByLabel("Explanation", { exact: true })
    .fill("Received returned parcel; inspection pending");
  await adjustment
    .getByRole("button", { name: "Record movement", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Inventory movement recorded" }),
  ).toBeVisible();
  const after = (
    await (await page.request.get("/api/admin/products")).json()
  ).find((p: any) => p.id === "patali");
  expect(after.stock).toBe(before.stock - 500);
  expect(after.reserved).toBe(before.reserved);
  expect(after.quarantined).toBe((before.quarantined ?? 0) + 500);
  await expect(
    page.getByRole("region", { name: "Stock movement history", exact: true }),
  ).toContainText("return_quarantine");
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Channel", exact: true })
    .selectOption("internal");
  await page
    .getByRole("combobox", { name: "Event", exact: true })
    .selectOption("return_recorded");
  const event = page.getByRole("row").filter({ hasText: order.id });
  await expect(event).toContainText("Internal event recorded");
  await event.getByRole("button", { name: "Acknowledge", exact: true }).click();
  await expect(
    event.getByRole("button", { name: "Acknowledged", exact: true }),
  ).toBeDisabled();
  const report = await (
    await page.request.get("/api/admin/reports?search=" + order.id)
  ).json();
  expect(report.totals.returned_orders).toBe(1);
  expect(report.totals.delivered_product_revenue).toBe(0);
  expect(report.totals.pending_cod).toBe(0);
  expect(report.totals.recorded_shipping_cost).toBe(4900);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Recent audit trail", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator(".panel")
      .filter({
        has: page.getByRole("heading", {
          name: "Recent audit trail",
          exact: true,
        }),
      }),
  ).toContainText("inventory.adjusted");
});
