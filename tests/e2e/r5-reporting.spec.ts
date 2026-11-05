import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
const origin = "http://127.0.0.1:4173";
test("R5E owner filters real orders, prints actual invoice, collects and settles COD, exports financial data and saves private notes", async ({
  page,
}, info) => {
  const note = "Private R5 operational note " + info.project.name;
  await page.addInitScript(() => localStorage.setItem("gram-consent", "no"));
  const created = await page.request.post("/api/orders", {
    headers: { Origin: origin },
    data: {
      key: randomUUID(),
      token: randomUUID() + randomUUID(),
      items: [{ id: "patali", weight: 500, quantity: 1 }],
      customer: {
        name: "R5 financial customer",
        phone: "01800000000",
        division: "Rajshahi",
        district: "Rajshahi",
        address: "Disposable finance address",
      },
      method: "home",
      accepted: true,
    },
  });
  expect(created.ok()).toBeTruthy();
  const order = await created.json();
  expect(
    (
      await page.request.post("/api/auth/login", {
        headers: { Origin: origin },
        data: {
          email: "r5e-admin@example.test",
          password: "E2E-staff-password-2026!",
        },
      })
    ).ok(),
  ).toBeTruthy();
  const fixtureProducts = await (
    await page.request.get("/api/admin/products")
  ).json();
  const expectedProductCost = Math.round(
    fixtureProducts.find((p: any) => p.id === "patali").cost / 2,
  );
  await page.goto("/admin");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search orders", exact: true })
    .fill(order.id);
  await page
    .getByRole("button", { name: "Search orders", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Filter orders by payment", exact: true })
    .selectOption("pending");
  const row = page.getByRole("row").filter({ hasText: order.id });
  await expect(row).toContainText("awaiting");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const file = await (await download).path();
  const csv = await readFile(file!, "utf8");
  expect(csv).toContain(order.id);
  expect(csv).toContain("37000");
  expect(csv).toContain("poisha");
  expect(csv).not.toContain("01800000000");
  expect(csv).not.toContain("R5 financial customer");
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
  await open();
  const invoice = page.getByRole("region", {
    name: "Order invoice",
    exact: true,
  });
  await expect(invoice).toContainText("R5 financial customer");
  await expect(invoice).toContainText("Disposable finance address");
  await expect(invoice).toContainText("0.5");
  await expect(invoice).toContainText("৳370");
  await expect(invoice).toContainText("Shipping charged: ৳120");
  await expect(invoice).toContainText("pending");
  await page.emulateMedia({ media: "print" });
  await expect(invoice).toBeVisible();
  await expect(
    invoice.getByRole("cell", {
      name: "Patali date palm jaggery",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".admin-sidebar")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  for (const next of [
    "confirmed",
    "packing",
    "ready",
    "shipped",
    "delivered",
  ]) {
    await open();
    await page
      .getByRole("button", { name: "Move to " + next, exact: true })
      .click();
    await expect(row).toContainText(next);
  }
  await page
    .getByRole("combobox", { name: "Filter orders by payment", exact: true })
    .selectOption("");
  for (const state of ["collected", "settled"]) {
    await open();
    await page
      .getByRole("button", { name: "Mark COD " + state, exact: true })
      .click();
    await expect(row).toContainText(state);
  }
  await page.getByRole("button", { name: "Customers", exact: true }).click();
  await page
    .getByLabel("Customer phone", { exact: true })
    .fill("+8801800000000");
  await page
    .getByRole("button", { name: "Find customer", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "01800000000", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: order.id + " · delivered", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Private staff note", exact: true })
    .fill(note);
  await page
    .getByRole("button", { name: "Find customer", exact: true })
    .click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Save or discard the private note" }),
  ).toContainText("Save or discard the private note");
  await page
    .getByRole("button", { name: "Discard note changes", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Private staff note", exact: true })
    .fill(note);
  await page.getByRole("button", { name: "Save note", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Private staff note saved",
  );
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Financial reporting", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Sales by product", exact: true }),
  ).toContainText("Patali");
  await expect(
    page.getByRole("region", { name: "Financial reports", exact: true }),
  ).toContainText("not audited profit");
  const report = await (
    await page.request.get("/api/admin/reports?search=" + order.id)
  ).json();
  expect(report.totals.settled_cod).toBe(37000);
  expect(report.totals.delivered_product_revenue).toBe(25000);
  expect(report.products[0].snapshotted_product_cost).toBe(expectedProductCost);
  expect(report.refundCashAmount).toBeNull();
  await mkdir("/tmp/gram-r5-E", { recursive: true });
  await page.screenshot({
    path: `/tmp/gram-r5-E/${info.project.name}-reports.png`,
    fullPage: true,
    scale: "css",
    animations: "disabled",
  });
});
