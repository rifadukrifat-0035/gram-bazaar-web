import { test } from "node:test";
import assert from "node:assert/strict";
import {
  csvForOrders,
  createProductDraft,
  filterOrders,
  tabsForRole,
} from "../../frontend/components/admin-data";

const order = {
  id: "GB-1",
  status: "awaiting",
  payment: "pending",
  total: 12500,
  subtotal: 10000,
  shipping: 2500,
  cost: 0,
  created_at: "2026-11-04T00:00:00.000Z",
  method: "home",
  customer: { name: 'A "Customer"', phone: "01700000000" },
  items: [],
  history: [],
  shipment: {},
};

test("admin tabs remain scoped to staff roles", () => {
  assert.deepEqual(tabsForRole("owner"), [
    "Overview",
    "Orders",
    "Products",
    "Inventory",
    "Notifications",
    "Customers",
    "Reports",
    "Analytics",
    "Settings",
  ]);
  assert.deepEqual(tabsForRole("inventory"), [
    "Products",
    "Inventory",
    "Notifications",
  ]);
  assert.deepEqual(tabsForRole("orders"), [
    "Orders",
    "Products",
    "Notifications",
  ]);
});

test("admin order filtering matches references and customers", () => {
  assert.deepEqual(filterOrders([order], "awaiting", "customer"), [order]);
  assert.deepEqual(filterOrders([order], "delivered", ""), []);
});

test("admin helpers preserve CSV safety and product defaults", () => {
  const csv = csvForOrders([order]);
  assert.match(csv, /"A ""Customer"""/);
  assert.match(csv, /125/);
  assert.equal(createProductDraft().category, "jaggery");
  assert.deepEqual(createProductDraft().weights, [500, 1000]);
});
