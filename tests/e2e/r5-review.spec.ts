import { advanceOrder } from "./order-review-actions";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const origin = "http://127.0.0.1:4173";
async function login(request: any, email: string) {
  expect(
    (
      await request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: { email, password: "E2E-staff-password-2026!" },
      })
    ).ok(),
  ).toBeTruthy();
}
async function settings(page: any) {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  return page.getByRole("form", {
    name: "Delivery configuration",
    exact: true,
  });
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
    .getByRole("button", { name: /Manage/ })
    .click();
  return page.getByRole("form", {
    name: "Manual shipment details",
    exact: true,
  });
}
test("review shipping: independent admin sessions preserve stale drafts, reject omitted snapshots and explicitly reconcile", async ({
  page,
  browser,
}) => {
  const second = await browser.newContext();
  const other = await second.newPage();
  await login(page.request, "r5d-admin@example.test");
  await login(second.request, "r5e-admin@example.test");
  const original = (await (await page.request.get("/api/catalog")).json())
    .shipping;
  try {
    const a = await settings(page),
      b = await settings(other),
      base = original.home.base / 100;
    const first = a
        .getByLabel("Rajshahi district, first kg (BDT)", { exact: true })
        .first(),
      draft = b
        .getByLabel("Rajshahi district, first kg (BDT)", { exact: true })
        .first();
    await first.fill(String(base + 1));
    await draft.fill(String(base + 2));
    await a
      .getByRole("button", { name: "Save delivery settings", exact: true })
      .click();
    await expect(a.getByRole("status")).toContainText(
      "Delivery settings saved",
    );
    const winner = (await (await page.request.get("/api/catalog")).json())
      .shipping;
    expect(
      (
        await second.request.post("/api/admin/settings", {
          headers: { Origin: origin },
          data: { key: "shipping", value: original },
        })
      ).status(),
    ).toBe(409);
    const conflict = other.waitForResponse(
      (r: any) => r.url().endsWith("/api/admin/settings") && r.status() === 409,
    );
    await b
      .getByRole("button", { name: "Save delivery settings", exact: true })
      .click();
    await conflict;
    await expect(b.getByRole("alert")).toContainText("snapshot");
    await expect(draft).toHaveValue(String(base + 2));
    expect(
      (await (await page.request.get("/api/catalog")).json()).shipping,
    ).toEqual(winner);
    await b
      .getByRole("button", {
        name: "Reload delivery settings (discard draft)",
        exact: true,
      })
      .click();
    await expect(draft).toHaveValue(String(base + 1));
    await draft.fill(String(base + 3));
    await b
      .getByRole("button", { name: "Save delivery settings", exact: true })
      .click();
    await expect(b.getByRole("status")).toContainText(
      "Delivery settings saved",
    );
    expect(
      (await (await page.request.get("/api/catalog")).json()).shipping.home
        .base,
    ).toBe((base + 3) * 100);
  } finally {
    const current = (await (await page.request.get("/api/catalog")).json())
      .shipping;
    expect(
      (
        await page.request.post("/api/admin/settings", {
          headers: { Origin: origin },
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
    await second.close();
  }
});
test("review shipment: two administrators cannot overwrite another saved reference and retain unsaved inputs on conflict", async ({
  page,
  browser,
}) => {
  const second = await browser.newContext(),
    other = await second.newPage();
  await login(page.request, "r5c-admin@example.test");
  await login(second.request, "r5f-admin@example.test");
  try {
    const created = await page.request.post("/api/orders", {
      headers: { Origin: origin },
      data: {
        key: randomUUID(),
        token: randomUUID() + randomUUID(),
        items: [{ id: "patali", weight: 500, quantity: 1 }],
        customer: {
          name: "Review shipment",
          phone: "01700000000",
          district: "Rajshahi",
          division: "Rajshahi",
          address: "Disposable shipment review address",
        },
        method: "home",
        accepted: true,
      },
    });
    expect(created.ok()).toBeTruthy();
    const o = await created.json();
    for(const status of ["confirmed","packing","ready"])await advanceOrder(page.request,o.id,status);
    const a = await open(page, o.id),
      b = await open(other, o.id);
    await a.getByLabel("Courier name", { exact: true }).fill("Admin A courier");
    await a
      .getByLabel("Tracking reference", { exact: true })
      .fill("WINNER-" + o.id);
    await b.getByLabel("Courier name", { exact: true }).fill("Admin B courier");
    await b
      .getByLabel("Tracking reference", { exact: true })
      .fill("LOCAL-DRAFT-" + o.id);
    await a.getByRole("button", { name: "Save shipment", exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Manual shipment recorded" }),
    ).toBeVisible();
    expect(
      (
        await second.request.post("/api/admin/order", {
          headers: { Origin: origin },
          data: {
            id: o.id,
            shipment: {
              courier: "Legacy overwrite",
              reference: "UNSAFE",
              cost: 0,
            },
          },
        })
      ).status(),
    ).toBe(409);
    const conflict = other.waitForResponse(
      (r: any) => r.url().endsWith("/api/admin/order") && r.status() === 409,
    );
    await b.getByRole("button", { name: "Save shipment", exact: true }).click();
    await conflict;
    await expect(
      other.getByRole("alert").filter({ hasText: "snapshot" }),
    ).toBeVisible();
    await expect(
      b.getByLabel("Tracking reference", { exact: true }),
    ).toHaveValue("LOCAL-DRAFT-" + o.id);
    await other
      .getByRole("button", {
        name: "Reload shipment (discard draft)",
        exact: true,
      })
      .click();
    await expect(
      b.getByLabel("Tracking reference", { exact: true }),
    ).toHaveValue("WINNER-" + o.id);
    await b
      .getByLabel("Tracking reference", { exact: true })
      .fill("RECONCILED-" + o.id);
    await b.getByRole("button", { name: "Save shipment", exact: true }).click();
    await expect(
      other.getByRole("status").filter({ hasText: "Manual shipment recorded" }),
    ).toBeVisible();
    const saved = await (
      await page.request.get("/api/admin/order?id=" + o.id)
    ).json();
    expect(saved.shipment.reference).toBe("RECONCILED-" + o.id);
    expect(saved.shipmentEvents).toHaveLength(2);
    expect(saved.payment).toBe("pending");
  } finally {
    await second.close();
  }
});
test("review inventory: procurement cost is absent while authorized product edits still save without changing it", async ({
  page,
  playwright,
}) => {
  const admin = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
  });
  await login(admin, "r5f-admin@example.test");
  await login(page.request, "e2e-inventory@example.test");
  const original = (await (await admin.get("/api/admin/products")).json()).find(
    (p: any) => p.id === "patali",
  );
  try {
    const visible = await (
      await page.request.get("/api/admin/products")
    ).json();
    expect(visible.every((p: any) => !Object.hasOwn(p, "cost"))).toBeTruthy();
    await page.goto("/admin");
    await page.getByRole("button", { name: "Products", exact: true }).click();
    await page
      .getByRole("row")
      .filter({ hasText: "Patali date palm jaggery" })
      .getByRole("button", { name: /Edit/ })
      .click();
    await expect(
      page.getByLabel("Cost / kg (BDT)", { exact: true }),
    ).toHaveCount(0);
    await page
      .getByLabel("Low-stock threshold (kg)", { exact: true })
      .fill(String(original.threshold / 1000 + 1));
    await page
      .getByRole("button", { name: "Save product", exact: true })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Saved successfully" }),
    ).toBeVisible();
    const saved = (await (await admin.get("/api/admin/products")).json()).find(
      (p: any) => p.id === "patali",
    );
    expect(saved.cost).toBe(original.cost);
    expect(saved.threshold).toBe(original.threshold + 1000);
  } finally {
    expect(
      (await admin.post("/api/admin/product", { data: original })).ok(),
    ).toBeTruthy();
    await admin.dispose();
  }
});
