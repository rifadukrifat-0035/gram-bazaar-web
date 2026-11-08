import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { actOnOrder, advanceOrder } from "./order-review-actions";
const headers = { Origin: "http://127.0.0.1:4173" },
  captures = "/tmp/gram-bazaar-r7c-recovery-20261108/screenshots";
async function login(request: any, email = "e2e-admin@example.test") {
  expect(
    (
      await request.post("/api/auth/login", {
        headers,
        data: { email, password: "E2E-staff-password-2026!" },
      })
    ).ok(),
  ).toBeTruthy();
}
async function fixture(request: any) {
  const token = randomUUID() + randomUUID();
  const r = await request.post("/api/orders", {
    headers,
    data: {
      key: randomUUID(),
      token,
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "Synthetic R7C Customer",
        phone: "01700000000",
        division: "Rajshahi",
        district: "Rajshahi",
        address: "Disposable courier test address",
      },
      method: "home",
      accepted: true,
    },
  });
  expect(r.ok()).toBeTruthy();
  return { ...(await r.json()), token };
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
  return page.getByRole("region", {
    name: "Courier dispatch and shipment management",
    exact: true,
  });
}
async function confirm(region: any, ref: string) {
  await region
    .getByLabel("Verified tracking reference", { exact: true })
    .fill(ref);
  await region
    .getByLabel("I independently verified the external booking outcome", {
      exact: true,
    })
    .check();
  await region
    .getByRole("button", { name: "Confirm verified reference", exact: true })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "manually recorded",
  );
}
test("R7C actual UI approval/ready, keyboard manual intent, unknown queue and verified reference preserve stock/COD and customer privacy", async ({
  page,
}, info) => {
  await mkdir(captures, { recursive: true });
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const order = await fixture(page.request);
  await login(page.request);
  const region = await open(page, order.id),
    start = region.getByRole("button", {
      name: "Start manual booking attempt",
      exact: true,
    });
  await expect(start).toBeDisabled();
  for (const status of ["confirmed", "packing", "ready"])
    await actOnOrder(page, status);
  await expect(start).toBeEnabled();
  await region
    .getByRole("combobox", {
      name: "Carrier for external manual booking",
      exact: true,
    })
    .selectOption("pathao");
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(region.getByRole("status").first()).toContainText(
    "booking requested",
  );
  await expect(
    page.getByRole("button", { name: "Move to shipped", exact: true }),
  ).toBeDisabled();
  await region
    .getByLabel("Private booking evidence / reason", { exact: true })
    .fill("External portal response was uncertain");
  await region
    .getByRole("button", { name: "Mark booking outcome unknown", exact: true })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "outcome unknown",
  );
  await expect(
    page.getByRole("button", { name: "Reject order", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Unresolved courier bookings", exact: true })
    .click();
  await expect(
    page.getByRole("row").filter({ hasText: order.id }),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Courier dispatch and shipment management"]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await region.screenshot({
    path: captures + "/" + info.project.name + "-unknown.png",
  });
  const ref = "R7C-MANUAL-" + randomUUID();
  await confirm(region, ref);
  const detail = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  expect(detail.courierBooking.provider).toBe("pathao");
  expect(detail.courierBooking.mode).toBe("manual");
  expect(detail.shipment.reference).toBe(ref);
  expect(detail.shipment.source).toBe("manual");
  expect(detail.status).toBe("ready");
  expect(detail.payment).toBe("pending");
  expect(detail.bookingSafety.automationEnabled).toBe(false);
  await region.screenshot({
    path: captures + "/" + info.project.name + "-recorded.png",
  });
  const tracked = await (
    await page.request.post("/api/track", {
      headers,
      data: { id: order.id, token: order.token },
    })
  ).json();
  expect(tracked.shipment.reference).toBe(ref);
  expect(tracked.courierBooking).toBeUndefined();
  expect(tracked.bookingSafety).toBeUndefined();
  expect(JSON.stringify(tracked)).not.toContain("External portal response");
});
test("R7C supervisor retry/cancellation and stale confirmation preserve manual draft and concurrent costs", async ({
  page,
  playwright,
}, info) => {
  await mkdir(captures, { recursive: true });
  const order = await fixture(page.request);
  await login(page.request);
  for (const status of ["confirmed", "packing", "ready"])
    await advanceOrder(page.request, order.id, status);
  const region = await open(page, order.id);
  await region
    .getByRole("button", { name: "Start manual booking attempt", exact: true })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "booking requested",
  );
  await region
    .getByLabel("Private booking evidence / reason", { exact: true })
    .fill("External outcome uncertain after portal submission");
  await region
    .getByRole("button", { name: "Mark booking outcome unknown", exact: true })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "outcome unknown",
  );
  const before = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  const staff = await playwright.request.newContext({
    baseURL: "http://127.0.0.1:4173",
    extraHTTPHeaders: headers,
  });
  try {
    await login(staff, "e2e-orders@example.test");
    expect(
      (
        await staff.post("/api/admin/dispatch/reconcile", {
          data: {
            orderId: order.id,
            expectedRevision: before.review_revision,
            idempotencyKey: randomUUID(),
            action: "mark_failed",
            outcomeVerified: true,
            reason: "Ordinary staff cannot clear uncertain bookings",
          },
        })
      ).status(),
    ).toBe(403);
  } finally {
    await staff.dispose();
  }
  await region
    .getByLabel("Private booking evidence / reason", { exact: true })
    .fill("Supervisor verified independently that no booking exists");
  await region
    .getByLabel("I independently verified the external booking outcome", {
      exact: true,
    })
    .check();
  await region
    .getByRole("button", { name: "Verify no booking exists", exact: true })
    .click();
  await expect(
    region.getByRole("button", {
      name: "Start manual booking attempt",
      exact: true,
    }),
  ).toBeEnabled();
  await region
    .getByRole("button", { name: "Start manual booking attempt", exact: true })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "booking requested",
  );
  const manual = region.getByRole("form", {
    name: "Manual shipment details",
    exact: true,
  });
  await manual
    .getByLabel("Private delivery notes", { exact: true })
    .fill("Unsubmitted draft must remain");
  let fresh = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  expect(
    (
      await page.request.post("/api/admin/order", {
        headers,
        data: {
          id: order.id,
          expectedShipment: fresh.shipment,
          shipment: {
            courier: "Synthetic external carrier",
            reference: "",
            cost: 7500,
            costRecorded: true,
            notes: "Concurrent verified fee",
          },
        },
      })
    ).ok(),
  ).toBeTruthy();
  await region
    .getByLabel("Verified tracking reference", { exact: true })
    .fill("R7C-RETRY-" + randomUUID());
  await region
    .getByLabel("I independently verified the external booking outcome", {
      exact: true,
    })
    .check();
  await region
    .getByRole("button", { name: "Confirm verified reference", exact: true })
    .click();
  await expect(region.getByRole("alert")).toContainText("conflict");
  await expect(
    manual.getByLabel("Private delivery notes", { exact: true }),
  ).toHaveValue("Unsubmitted draft must remain");
  // Explicit retry uses the freshly read snapshot; it only records a reference, never stale costs/notes.
  await region
    .getByRole("button", { name: "Confirm verified reference", exact: true })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "manually recorded",
  );
  fresh = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  expect(fresh.shipment.cost).toBe(7500);
  expect(fresh.shipment.notes).toBe("Concurrent verified fee");
  expect(fresh.courierBooking.id).not.toBe(before.courierBooking.id);
  await region
    .getByLabel("Private booking evidence / reason", { exact: true })
    .fill("Supervisor independently verified external cancellation");
  await region
    .getByLabel("I independently verified the external booking outcome", {
      exact: true,
    })
    .check();
  await region
    .getByRole("button", {
      name: "Pause dispatch for external cancellation",
      exact: true,
    })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "cancel requested",
  );
  await expect(
    page.getByRole("button", { name: "Move to shipped", exact: true }),
  ).toBeDisabled();
  await region
    .getByLabel("Private booking evidence / reason", { exact: true })
    .fill("Supervisor independently verified completed external cancellation");
  await region
    .getByLabel("I independently verified the external booking outcome", {
      exact: true,
    })
    .check();
  await region
    .getByRole("button", {
      name: "Record verified external cancellation",
      exact: true,
    })
    .click();
  await expect(region.getByRole("status").first()).toContainText(
    "cancel confirmed",
  );
  await expect(
    page.getByRole("button", { name: "Move to shipped", exact: true }),
  ).toBeDisabled();
  const after = await (
    await page.request.get("/api/admin/order?id=" + order.id)
  ).json();
  expect(after.courierBookings.map((b: any) => b.booking_state).sort()).toEqual(
    ["cancel_confirmed", "known_rejected"],
  );
  expect(after.status).toBe("ready");
  expect(after.payment).toBe("pending");
  await region.getByText("Recorded shipment history", { exact: true }).click();
  await region.screenshot({
    path: captures + "/" + info.project.name + "-cancelled.png",
  });
});
