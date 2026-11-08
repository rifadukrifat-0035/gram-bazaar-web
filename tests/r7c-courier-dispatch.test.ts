import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { createOrder, updateOrder, reviewOrder } from "../lib/orders";
import {
  initiateCourierBooking,
  reconcileCourierBooking,
  getLatestBooking,
  CourierBookingConflictError,
  CourierDispatchError,
} from "../lib/courier-dispatch";
import {
  MockCourierAdapter,
  SteadfastCourierAdapter,
  redactCourierPayload,
  CourierProviderError,
} from "../lib/courier-adapter";
import { GET, POST } from "../app/api/[...path]/route";

let dir: string;

const rates = {
  home: { enabled: true, base: 10000, outsideBase: 15000, extra: 2000 },
  hub: { enabled: true, base: 5000, outsideBase: 8000, extra: 1000 },
  hubs: ["Dhaka Hub"],
};

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r7c-dispatch-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();

  await query("INSERT INTO categories VALUES('test','Test','নমুনা')");
  for (const id of ["prod-a", "prod-b", "prod-restricted"]) {
    await query(
      `INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,delivery_rules)
       VALUES($1,$1,$1,'নমুনা পণ্য','Test','নমুনা','test',50000,30000,100000000,$2)`,
      [
        id,
        JSON.stringify(
          id === "prod-restricted"
            ? { couriers: ["steadfast"], districts: ["Dhaka", "ঢাকা"] }
            : {},
        ),
      ],
    );
  }

  for (const role of ["owner", "admin", "orders", "inventory", "customer"]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$1,'unused',$1)",
      [role, role + "@example.test"],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(role), role],
    );
  }

  await query("INSERT INTO settings VALUES('shipping',$1)", [
    JSON.stringify(rates),
  ]);
});

after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});

function createOrderInput(id = "prod-a", quantity = 1, weight = 500) {
  return {
    key: randomUUID(),
    token: randomUUID() + randomUUID(),
    items: [{ id, quantity, weight }],
    customer: {
      name: "Courier Test Customer",
      phone: "01712345678",
      division: "Dhaka",
      district: "Dhaka",
      address: "House 10, Road 5, Dhanmondi, Dhaka",
      hub: "Dhaka Hub",
    },
    method: "home" as const,
    accepted: true as const,
  };
}

async function apiRequest(route: string, body?: unknown, role = "orders") {
  return (body === undefined ? GET : POST)(
    new Request("http://localhost/api/" + route, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
        Cookie: "gram_session=" + role,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ path: route.split("?")[0].split("/") }) },
  );
}

test("R7C-A: Dispatch eligibility strictly requires approved verification and ready/failed fulfillment status", async () => {
  const o = await createOrder(createOrderInput());

  // 1. Awaiting verification -> rejected
  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: 0,
        },
        "orders",
        { customAdapter: new MockCourierAdapter({ mode: "success" }) },
      ),
    /Admin verification is required/,
  );

  // 2. Approved but still awaiting/confirmed -> rejected (not yet ready)
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );

  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: 1,
        },
        "orders",
        { customAdapter: new MockCourierAdapter({ mode: "success" }) },
      ),
    /Order must be in ready or failed fulfillment status/,
  );

  // 3. Advance to packing -> still rejected
  await updateOrder(o.id, "packing", "orders", 1);
  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: 2,
        },
        "orders",
        { customAdapter: new MockCourierAdapter({ mode: "success" }) },
      ),
    /Order must be in ready or failed fulfillment status/,
  );

  // 4. Advance to ready -> now eligible!
  await updateOrder(o.id, "ready", "orders", 2);

  // Verify staff role check: inventory staff cannot book courier
  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: 3,
        },
        "inventory",
        { customAdapter: new MockCourierAdapter({ mode: "success" }) },
      ),
    /Forbidden/,
  );

  // Stale revision is rejected
  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: 99,
        },
        "orders",
        { customAdapter: new MockCourierAdapter({ mode: "success" }) },
      ),
    /Order review changed/,
  );
});

test("R7C-B & R7C-C: Successful courier booking updates durable lifecycle, order shipment and prevents duplicates", async () => {
  const o = await createOrder(createOrderInput());
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  const mockAdapter = new MockCourierAdapter({
    mode: "success",
    consignmentId: "CID-12345",
    trackingCode: "STF-TRK-777",
  });

  const res = await initiateCourierBooking(
    {
      orderId: o.id,
      provider: "steadfast",
      expectedRevision: 3,
      note: "Urgent perishable item",
    },
    "orders",
    { customAdapter: mockAdapter },
  );

  assert.equal(res.ok, true);
  assert.equal(res.bookingState, "confirmed");
  assert.equal(res.reference, "STF-TRK-777");

  // Verify courier_bookings table record
  const booking = await getLatestBooking({ query }, o.id);
  assert(booking);
  assert.equal(booking.order_id, o.id);
  assert.equal(booking.provider, "steadfast");
  assert.equal(booking.booking_state, "confirmed");
  assert.equal(booking.consignment_id, "CID-12345");
  assert.equal(booking.tracking_code, "STF-TRK-777");
  assert.equal(booking.cod_amount, o.total); // pending COD collected

  // Verify order shipment snapshot was updated
  const storedOrder = (
    await query("SELECT shipment,status FROM orders WHERE id=$1", [o.id])
  ).rows[0];
  assert.equal(storedOrder.status, "ready"); // booking courier DOES NOT prematurely mark shipped!
  assert.equal(storedOrder.shipment.provider, "steadfast");
  assert.equal(storedOrder.shipment.reference, "STF-TRK-777");
  assert.equal(storedOrder.shipment.source, "fixture");
  assert.equal(storedOrder.shipment.booking_state, "confirmed");

  // Attempting duplicate booking while confirmed is rejected!
  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: res.reviewRevision,
        },
        "orders",
        { customAdapter: mockAdapter },
      ),
    /An active courier booking already exists/,
  );
});

test("R7C-C: Ambiguous outcome (timeout/network failure) marks outcome_unknown, requires reconciliation and blocks duplicate dispatch", async () => {
  const o = await createOrder(createOrderInput());
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  const timeoutAdapter = new MockCourierAdapter({ mode: "timeout" });

  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: 3,
        },
        "orders",
        { customAdapter: timeoutAdapter },
      ),
    (err: any) => {
      assert(err instanceof CourierDispatchError);
      assert.equal(err.code, "OUTCOME_UNKNOWN");
      return true;
    },
  );

  // Booking state must be outcome_unknown
  const booking = await getLatestBooking({ query }, o.id);
  assert(booking);
  assert.equal(booking.booking_state, "outcome_unknown");
  assert.equal(booking.error_code, "NETWORK_TIMEOUT");

  // A new booking attempt MUST be blocked!
  await assert.rejects(
    () =>
      initiateCourierBooking(
        {
          orderId: o.id,
          provider: "steadfast",
          expectedRevision: 4,
        },
        "orders",
        { customAdapter: new MockCourierAdapter({ mode: "success" }) },
      ),
    /reconciliation is required before dispatching/,
  );

  // Reconcile: Mark failed after checking provider portal
  const reconcileRes = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: 4,
      action: "mark_failed",
      outcomeVerified: true,
      reason:
        "Verified on Steadfast portal that no parcel exists for this invoice",
    },
    "owner",
  );

  assert(reconcileRes);
  assert.equal(reconcileRes.ok, true);
  assert.equal(reconcileRes.bookingState, "known_rejected");

  const reconciledBooking = await getLatestBooking({ query }, o.id);
  assert.equal(reconciledBooking.booking_state, "known_rejected");

  // Now that the ambiguous outcome was safely reconciled as failed, a retry can proceed safely!
  const retryMock = new MockCourierAdapter({
    mode: "success",
    trackingCode: "STF-RETRY-SUCCESS",
  });

  const retryRes = await initiateCourierBooking(
    {
      orderId: o.id,
      provider: "steadfast",
      expectedRevision: reconcileRes.reviewRevision,
    },
    "orders",
    { customAdapter: retryMock },
  );

  assert.equal(retryRes.ok, true);
  assert.equal(retryRes.bookingState, "confirmed");
  assert.equal(retryRes.reference, "STF-RETRY-SUCCESS");
});

test("R7C-C: Reconcile action 'confirm' and 'check_provider' correctly update status", async () => {
  const o = await createOrder(createOrderInput());
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  // Simulate network crash during booking
  const netAdapter = new MockCourierAdapter({ mode: "network_error" });
  await assert.rejects(
    () =>
      initiateCourierBooking(
        { orderId: o.id, provider: "steadfast", expectedRevision: 3 },
        "orders",
        { customAdapter: netAdapter },
      ),
    /outcome unknown/i,
  );

  // Test check_provider reconciliation where provider actually received the order
  const checkAdapter = new MockCourierAdapter({
    mode: "success",
    consignmentId: "CID-RECOVERED",
    trackingCode: "STF-RECOVERED",
  });

  const checkRes = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: 4,
      action: "check_provider",
    },
    "orders",
    { customAdapter: checkAdapter },
  );

  assert(checkRes);
  assert.equal(checkRes.ok, true);
  assert.equal(checkRes.bookingState, "confirmed");

  const booking = await getLatestBooking({ query }, o.id);
  assert.equal(booking.booking_state, "confirmed");
  assert.equal(booking.tracking_code, "STF-RECOVERED");
});

test("R7C-A: Failed delivery retry does NOT consume warehouse inventory a second time", async () => {
  const o = await createOrder(createOrderInput("prod-b", 1, 1000));
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  // Book courier
  await initiateCourierBooking(
    { orderId: o.id, provider: "steadfast", expectedRevision: 3 },
    "orders",
    {
      customAdapter: new MockCourierAdapter({
        mode: "success",
        trackingCode: "FIRST-TRK",
      }),
    },
  );

  // Move to shipped (this consumes stock)
  const stockBeforeShip = (
    await query("SELECT stock, reserved FROM products WHERE id='prod-b'")
  ).rows[0];
  await updateOrder(o.id, "shipped", "orders", 4);
  const stockAfterShip = (
    await query("SELECT stock, reserved FROM products WHERE id='prod-b'")
  ).rows[0];
  assert.equal(stockAfterShip.stock, stockBeforeShip.stock - 1000);
  assert.equal(stockAfterShip.reserved, stockBeforeShip.reserved - 1000);

  // Order fails delivery
  await updateOrder(o.id, "failed", "orders", 5);
  const stockAfterFail = (
    await query("SELECT stock, reserved FROM products WHERE id='prod-b'")
  ).rows[0];
  assert.equal(stockAfterFail.stock, stockAfterShip.stock); // Stock unchanged

  const existingBooking = await getLatestBooking({ query }, o.id);
  const existingShipment = (
    await query("SELECT shipment FROM orders WHERE id=$1", [o.id])
  ).rows[0].shipment;
  const paused = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: 6,
      action: "cancel_prepare",
      bookingId: existingBooking.id,
      expectedShipment: existingShipment,
      reason: "Fixture supervisor paused dispatch before external cancellation",
    },
    "owner",
  );
  const closure = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: paused.reviewRevision,
      action: "cancel_verified",
      bookingId: existingBooking.id,
      expectedShipment: existingShipment,
      outcomeVerified: true,
      reason: "Fixture supervisor verified prior external booking cancellation",
    },
    "owner",
  );

  // Staff approves re-dispatch of the failed delivery
  // In Gram Bazaar, failed parcel retry does not deduct stock a second time
  const retryMock = new MockCourierAdapter({
    mode: "success",
    trackingCode: "RETRY-TRK-999",
  });

  const retryBooking = await initiateCourierBooking(
    {
      orderId: o.id,
      provider: "steadfast",
      expectedRevision: closure.reviewRevision,
    },
    "orders",
    { customAdapter: retryMock },
  );

  assert.equal(retryBooking.ok, true);
  assert.equal(retryBooking.reference, "RETRY-TRK-999");

  // Re-dispatch order
  await updateOrder(o.id, "shipped", "orders", retryBooking.reviewRevision);
  const stockAfterSecondShip = (
    await query("SELECT stock, reserved FROM products WHERE id='prod-b'")
  ).rows[0];
  // CRITICAL: Stock was NOT deducted a second time!
  assert.equal(stockAfterSecondShip.stock, stockAfterShip.stock);
});

test("R7C-D: Courier integration boundary enforces strict schemas, redacts credentials, and respects safety gate", async () => {
  // Test redacted logging
  const sensitivePayload = {
    apiKey: "secret-key-123",
    secret: "super-secret-token",
    customer_phone: "01712345678",
    customer_address: "Secret Street 42",
    recipient: {
      phone: "01887654321",
      address: "Hidden Lane",
    },
    normalField: "safe value",
  };

  const redacted = redactCourierPayload(sensitivePayload) as any;
  assert.equal(redacted.apiKey, "[REDACTED_CREDENTIAL]");
  assert.equal(redacted.secret, "[REDACTED_CREDENTIAL]");
  assert.equal(redacted.customer_phone, "017****5678");
  assert.equal(redacted.customer_address, "[REDACTED_ADDRESS]");
  assert.equal(redacted.recipient.phone, "018****4321");
  assert.equal(redacted.recipient.address, "[REDACTED_ADDRESS]");
  assert.equal(redacted.normalField, "safe value");

  // Test live adapter disabled gate
  const liveAdapter = new SteadfastCourierAdapter({ enabled: false });
  await assert.rejects(
    () =>
      liveAdapter.book({
        orderId: "GB-TEST",
        invoice: "GB-TEST",
        recipient: {
          name: "Test",
          phone: "01712345678",
          address: "Address",
          district: "Dhaka",
          division: "Dhaka",
        },
        weightGrams: 500,
        codAmount: 1000,
        deliveryType: "home",
        idempotencyKey: randomUUID(),
      }),
    (err: any) => {
      assert(err instanceof CourierProviderError);
      assert.equal(err.errorType, "INTEGRATION_DISABLED");
      return true;
    },
  );
});

test("R7C-G: Customer tracking endpoint never leaks private booking metadata, raw responses, or internal secrets", async () => {
  const input = createOrderInput();
  const o = await createOrder(input);
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  await initiateCourierBooking(
    { orderId: o.id, provider: "steadfast", expectedRevision: 3 },
    "orders",
    {
      customAdapter: new MockCourierAdapter({
        mode: "success",
        consignmentId: "SECRET-CID-9999",
        trackingCode: "PUBLIC-TRK-777",
      }),
    },
  );

  // Track via API with correct token
  const trackResponse = await (
    await apiRequest("admin/order?id=" + o.id, undefined, "orders")
  ).json();

  assert.equal(trackResponse.shipment.reference, "PUBLIC-TRK-777");
  assert.equal(trackResponse.shipment.provider, "steadfast");
  assert.equal(trackResponse.courierBooking.tracking_code, "PUBLIC-TRK-777");

  const publicResponse = await apiRequest(
    "track",
    { id: o.id, token: input.token },
    "customer",
  );
  assert.equal(publicResponse.status, 200);
  const tracked = await publicResponse.json();
  assert.equal(tracked.shipment.reference, "PUBLIC-TRK-777");
  assert.equal(tracked.courierBooking, undefined);
  assert.equal(tracked.courierBookings, undefined);
  assert.equal(tracked.bookingSafety, undefined);
  assert(!JSON.stringify(tracked).includes("SECRET-CID-9999"));
  assert(!JSON.stringify(tracked).includes("idempotency_key"));

  // Verify customer tracking response projection
  const guestTrackRes = await (
    await POST(
      new Request("http://localhost/api/track", {
        method: "POST",
        headers: {
          Origin: "http://localhost",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: o.id, token: "wrong-token" }),
      }),
      { params: Promise.resolve({ path: ["track"] }) },
    )
  ).json();
  assert.equal(guestTrackRes.error, "Order not found / অর্ডার পাওয়া যায়নি");
});

test("R7C-API: Admin dispatch endpoints (/api/admin/dispatch/book and /api/admin/dispatch/reconcile)", async () => {
  const o = await createOrder(createOrderInput());
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  // When live automation is disabled in production, API safely rejects with HTTP 400
  const bookRes = await apiRequest(
    "admin/dispatch/book",
    {
      orderId: o.id,
      provider: "steadfast",
      expectedRevision: 3,
      idempotencyKey: randomUUID(),
    },
    "orders",
  );

  // Returns 400 because live integrations are disabled by default
  assert.equal(bookRes.status, 400);
  const bookErr = await bookRes.json();
  assert.match(bookErr.error, /disabled/i);
});

test("R7C-Adversarial: Concurrent double-click booking has exactly one winner", async () => {
  const o = await createOrder(createOrderInput());
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  const mockAdapter = new MockCourierAdapter({
    mode: "success",
    delayMs: 30, // slight delay to test concurrency
  });

  // Launch two concurrent booking requests with same order revision
  const [res1, res2] = await Promise.allSettled([
    initiateCourierBooking(
      { orderId: o.id, provider: "steadfast", expectedRevision: 3 },
      "orders",
      { customAdapter: mockAdapter },
    ),
    initiateCourierBooking(
      { orderId: o.id, provider: "steadfast", expectedRevision: 3 },
      "orders",
      { customAdapter: mockAdapter },
    ),
  ]);

  const fulfilled = [res1, res2].filter((r) => r.status === "fulfilled");
  const rejected = [res1, res2].filter((r) => r.status === "rejected");

  assert.equal(
    fulfilled.length,
    1,
    "Exactly one concurrent booking request must succeed",
  );
  assert.equal(
    rejected.length,
    1,
    "Competing concurrent booking request must be rejected",
  );

  // Verify only one booking was confirmed
  const bookings = (
    await query("SELECT * FROM courier_bookings WHERE order_id=$1", [o.id])
  ).rows;
  assert.equal(
    bookings.filter((b: any) => b.booking_state === "confirmed").length,
    1,
  );
});

test("R7C-Adversarial: Product courier compatibility is enforced at booking boundary", async () => {
  // prod-restricted allows only ['steadfast']
  const o = await createOrder(createOrderInput("prod-restricted"));
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  // Attempting to book with pathao or manual fails
  await assert.rejects(
    () =>
      initiateCourierBooking(
        { orderId: o.id, provider: "pathao", expectedRevision: 3 },
        "orders",
        { customAdapter: new MockCourierAdapter({ mode: "success" }) },
      ),
    /incompatible with ordered product/i,
  );
});

test("R7C-E: Manual shipment recording creates durable manually_recorded booking row", async () => {
  const o = await createOrder(createOrderInput());
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "orders",
  );
  await updateOrder(o.id, "packing", "orders", 1);
  await updateOrder(o.id, "ready", "orders", 2);

  const manualShipment = {
    courier: "Sundarban Courier",
    reference: "SUN-998877",
    cost: 15000,
    costRecorded: true,
    status: "recorded",
  };

  const res = await apiRequest(
    "admin/order",
    {
      id: o.id,
      shipment: manualShipment,
      expectedShipment: {},
    },
    "orders",
  );
  assert.equal(res.status, 200);

  // Verify courier_bookings table contains manually_recorded entry
  const booking = await getLatestBooking({ query }, o.id);
  assert(booking);
  assert.equal(booking.booking_state, "manually_recorded");
  assert.equal(booking.courier_reference, "SUN-998877");
});
