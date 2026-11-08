import { transaction as transactionFixture } from "../lib/db";
import { recordShipment as recordFixtureShipment } from "../lib/shipments";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { initialize, query, close } from "../lib/db";
import { createOrder, reviewOrder, updateOrder } from "../lib/orders";
import {
  initiateCourierBooking,
  reconcileCourierBooking,
  getLatestBooking,
} from "../lib/courier-dispatch";
import { MockCourierAdapter } from "../lib/courier-adapter";
let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r7c-recovery-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('r7c','Recovery','নমুনা')");
  for (const role of ["owner", "orders", "inventory"])
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$1||'@example.test',$1,'unused',$1)",
      [role],
    );
  await query("INSERT INTO settings VALUES('shipping',$1)", [
    JSON.stringify({
      home: { enabled: true, base: 10000, extra: 1000 },
      hub: { enabled: false, base: 0, extra: 0 },
      hubs: [],
    }),
  ]);
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});
async function fixture() {
  const id = randomUUID();
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES($1,$1,'Synthetic','নমুনা','Fixture','নমুনা','r7c',50000,30000,100000)",
    [id],
  );
  const token = randomUUID() + randomUUID();
  const o = await createOrder({
    key: randomUUID(),
    token,
    items: [{ id, weight: 500, quantity: 1 }],
    customer: {
      name: "Synthetic Recovery",
      phone: "01700000000",
      division: "Dhaka",
      district: "Dhaka",
      address: "Disposable fixture",
    },
    method: "home",
    accepted: true,
  });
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
  return { ...o, product: id, token };
}
const request = (id: string) => ({
  orderId: id,
  provider: "steadfast" as const,
  expectedRevision: 3,
  idempotencyKey: randomUUID(),
});
async function unknown(id: string) {
  await assert.rejects(() =>
    initiateCourierBooking(request(id), "orders", {
      customAdapter: new MockCourierAdapter({ mode: "timeout" }),
    }),
  );
}
test("R7C recovery: unknown outcome fences physical dispatch, Hold and Reject without releasing stock", async () => {
  for (const action of ["dispatch", "hold", "reject"]) {
    const o = await fixture();
    await unknown(o.id);
    const before = (
      await query("SELECT stock,reserved FROM products WHERE id=$1", [
        o.product,
      ])
    ).rows[0];
    await assert.rejects(() =>
      action === "dispatch"
        ? updateOrder(o.id, "shipped", "orders", 4)
        : reviewOrder(
            o.id,
            {
              action,
              expectedRevision: 4,
              reason: "Resolve the external booking first",
            },
            "orders",
          ),
    );
    assert.deepEqual(
      (
        await query("SELECT stock,reserved FROM products WHERE id=$1", [
          o.product,
        ])
      ).rows[0],
      before,
    );
  }
});
test("R7C recovery: exact HTTP-equivalent retry returns the original booking without another adapter call", async () => {
  const o = await fixture(),
    v = request(o.id);
  let calls = 0;
  const fixtureAdapter = new MockCourierAdapter();
  const adapter = {
    book: async (r: any) => {
      calls++;
      return fixtureAdapter.book(r);
    },
    checkStatus: async () => ({ found: false }),
  };
  const first = await initiateCourierBooking(v, "orders", {
    customAdapter: adapter,
  });
  const again = await initiateCourierBooking(v, "orders", {
    customAdapter: adapter,
  });
  assert.equal(again.bookingId, first.bookingId);
  assert.equal(calls, 1);
});
test("R7C recovery: malformed provider success cannot create undefined reference or confirmed booking", async () => {
  const o = await fixture();
  await assert.rejects(() =>
    initiateCourierBooking(request(o.id), "orders", {
      customAdapter: {
        book: async () => ({ success: false, status: "invalid" }),
        checkStatus: async () => ({ found: false }),
      },
    }),
  );
  const b = await getLatestBooking({ query }, o.id);
  assert.equal(b.booking_state, "outcome_unknown");
  assert.notEqual(b.courier_reference, "undefined");
});
test("R7C recovery: provider not-found is not proof of absence and ordinary staff cannot clear uncertainty", async () => {
  const o = await fixture();
  await unknown(o.id);
  const res = await reconcileCourierBooking(
    { orderId: o.id, expectedRevision: 4, action: "check_provider" },
    "owner",
    {
      customAdapter: {
        book: async () => {
          throw Error("not used");
        },
        checkStatus: async () => ({ found: false }),
      },
    },
  );
  assert.equal(res?.bookingState, "outcome_unknown");
  await assert.rejects(
    () =>
      reconcileCourierBooking(
        {
          orderId: o.id,
          expectedRevision: res!.reviewRevision,
          action: "mark_failed",
          reason: "Unsafe unverified absence claim",
        },
        "orders",
      ),
    /Forbidden/,
  );
});
test("R7C recovery: provider COD uses BDT while durable financial amounts remain poisha", async () => {
  const o = await fixture();
  let amount: number | undefined;
  const mock = new MockCourierAdapter();
  await initiateCourierBooking(request(o.id), "orders", {
    customAdapter: {
      book: async (r) => {
        amount = r.codAmount;
        return mock.book(r);
      },
      checkStatus: async () => ({ found: false }),
    },
  });
  assert.equal(amount, o.total / 100);
  assert.equal((await getLatestBooking({ query }, o.id)).cod_amount, o.total);
});
test("R7C recovery: disabled integration refuses before creating booking intents", async () => {
  const o = await fixture();
  await assert.rejects(
    () => initiateCourierBooking(request(o.id), "orders"),
    /disabled/i,
  );
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS n FROM courier_bookings WHERE order_id=$1",
        [o.id],
      )
    ).rows[0].n,
    0,
  );
});

test("R7C recovery: processing lease blocks supervisor clearance and late success preserves concurrent manual costs", async () => {
  const o = await fixture();
  let release!: (value: any) => void;
  let entered!: () => void;
  const started = new Promise<void>((r) => (entered = r));
  const response = new Promise<any>((r) => (release = r));
  const work = initiateCourierBooking(request(o.id), "orders", {
    customAdapter: {
      book: async () => {
        entered();
        return response;
      },
      checkStatus: async () => ({ found: false }),
    },
  });
  await started;
  await assert.rejects(
    () =>
      reconcileCourierBooking(
        {
          orderId: o.id,
          expectedRevision: 4,
          action: "mark_failed",
          outcomeVerified: true,
          reason: "A processing call must not be cleared",
        },
        "owner",
      ),
    /in flight/,
  );
  // A second authorized session records costs while the provider is outside every DB lock.
  await transactionFixture(async (db) => {
    const row = (
      await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [o.id])
    ).rows[0];
    await recordFixtureShipment(
      db,
      row,
      {
        courier: "Manual fixture",
        reference: "",
        cost: 7500,
        costRecorded: true,
        notes: "Concurrent cost evidence",
      },
      "orders",
    );
  });
  release({ success: true, status: "accepted", trackingCode: "LATE-FIXTURE" });
  await work;
  const saved = (await query("SELECT * FROM orders WHERE id=$1", [o.id]))
    .rows[0];
  assert.equal(saved.shipment.cost, 7500);
  assert.equal(saved.shipment.notes, "Concurrent cost evidence");
  assert.equal(saved.shipment.reference, "LATE-FIXTURE");
  assert.equal(saved.status, "ready");
  assert.equal(saved.payment, "pending");
});
test("R7C recovery: role revocation during fixture call quarantines confirmed evidence without publishing shipment", async () => {
  const o = await fixture();
  let release!: (value: any) => void;
  let entered!: () => void;
  const started = new Promise<void>((r) => (entered = r));
  const response = new Promise<any>((r) => (release = r));
  const work = initiateCourierBooking(request(o.id), "orders", {
    customAdapter: {
      book: async () => {
        entered();
        return response;
      },
      checkStatus: async () => ({ found: false }),
    },
  });
  await started;
  await query("UPDATE users SET role='inventory' WHERE id='orders'");
  try {
    release({
      success: true,
      status: "accepted",
      trackingCode: "PRIVATE-LATE-REF",
    });
    await assert.rejects(() => work, /reconciliation/i);
    const b = await getLatestBooking({ query }, o.id);
    assert.equal(b.booking_state, "reconciliation_required");
    assert.equal(b.courier_reference, "PRIVATE-LATE-REF");
    assert.deepEqual(
      (await query("SELECT shipment FROM orders WHERE id=$1", [o.id])).rows[0]
        .shipment,
      {},
    );
  } finally {
    await query("UPDATE users SET role='orders' WHERE id='orders'");
  }
});
test("R7C recovery: hard timeout and successful response followed by DB write failure remain quarantined, never retried", async () => {
  const o = await fixture(),
    v = request(o.id);
  let calls = 0;
  const adapter = {
    book: async () => {
      calls++;
      return new Promise<any>(() => {});
    },
    checkStatus: async () => ({ found: false }),
  };
  await assert.rejects(
    () =>
      initiateCourierBooking(v, "orders", {
        customAdapter: adapter,
        timeoutMs: 10,
      }),
    /outcome unknown/,
  );
  const retry = await initiateCourierBooking(v, "orders", {
    customAdapter: adapter,
  });
  assert.equal(retry.bookingState, "outcome_unknown");
  assert.equal(calls, 1);
  const other = await fixture();
  await query(
    "CREATE FUNCTION r7c_reject_shipment() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Synthetic persistence failure'; END $$",
  );
  await query(
    "CREATE TRIGGER r7c_reject_shipment BEFORE INSERT ON shipment_events FOR EACH ROW EXECUTE FUNCTION r7c_reject_shipment()",
  );
  try {
    await assert.rejects(
      () =>
        initiateCourierBooking(request(other.id), "orders", {
          customAdapter: new MockCourierAdapter({
            trackingCode: "ACCEPTED-BEFORE-DB-FAILURE",
          }),
        }),
      /reconciliation/i,
    );
    const b = await getLatestBooking({ query }, other.id);
    assert.equal(b.booking_state, "reconciliation_required");
    assert.equal(b.courier_reference, "ACCEPTED-BEFORE-DB-FAILURE");
    assert.deepEqual(
      (await query("SELECT shipment FROM orders WHERE id=$1", [other.id]))
        .rows[0].shipment,
      {},
    );
  } finally {
    await query("DROP TRIGGER r7c_reject_shipment ON shipment_events");
    await query("DROP FUNCTION r7c_reject_shipment()");
  }
});
test("R7C recovery: manual intent, unknown, explicit evidence and cancellation preserve legacy reference and block resurrection", async () => {
  const o = await fixture();
  const started = await initiateCourierBooking(
    { ...request(o.id), provider: "pathao", mode: "manual" },
    "orders",
  );
  assert.equal(started.bookingState, "booking_requested");
  let rev = started.reviewRevision;
  const u = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: rev,
      action: "mark_unknown",
      reason: "External portal response uncertain",
    },
    "orders",
  );
  rev = u.reviewRevision;
  await assert.rejects(() =>
    reconcileCourierBooking(
      {
        orderId: o.id,
        expectedRevision: rev,
        action: "confirm",
        reference: "MANUAL-REF",
        expectedShipment: {},
      },
      "orders",
    ),
  );
  const confirmed = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: rev,
      action: "confirm",
      reference: "MANUAL-REF",
      outcomeVerified: true,
      expectedShipment: {},
    },
    "orders",
  );
  let row = (await query("SELECT * FROM orders WHERE id=$1", [o.id])).rows[0];
  const b = await getLatestBooking({ query }, o.id);
  await assert.rejects(
    () =>
      reconcileCourierBooking(
        {
          orderId: o.id,
          expectedRevision: confirmed.reviewRevision,
          action: "cancel_verified",
          bookingId: b.id,
          outcomeVerified: true,
          expectedShipment: row.shipment,
          reason: "Unprivileged cancellation must fail",
        },
        "orders",
      ),
    /Forbidden/,
  );
  const pause = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: confirmed.reviewRevision,
      action: "cancel_prepare",
      bookingId: b.id,
      expectedShipment: row.shipment,
      reason: "Pause warehouse dispatch before external cancellation",
    },
    "owner",
  );
  const c = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: pause.reviewRevision,
      action: "cancel_verified",
      bookingId: b.id,
      outcomeVerified: true,
      expectedShipment: row.shipment,
      reason: "Supervisor verified external cancellation",
    },
    "owner",
  );
  await assert.rejects(
    () => updateOrder(o.id, "shipped", "orders", c.reviewRevision),
    /reference was cancelled/,
  );
  await transactionFixture(async (db) => {
    row = (
      await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [o.id])
    ).rows[0];
    await recordFixtureShipment(
      db,
      row,
      { ...row.shipment, notes: "Annotation must not recreate booking" },
      "orders",
    );
  });
  assert.equal(
    (await getLatestBooking({ query }, o.id)).booking_state,
    "cancel_confirmed",
  );
  const next = await initiateCourierBooking(
    { ...request(o.id), mode: "manual", expectedRevision: c.reviewRevision },
    "orders",
  );
  assert.notEqual(next.bookingId, b.id);
});

test("R7C recovery: lookup command replay returns its receipt without another provider lookup", async () => {
  const o = await fixture();
  await unknown(o.id);
  let calls = 0;
  const input = {
    orderId: o.id,
    expectedRevision: 4,
    idempotencyKey: randomUUID(),
    action: "check_provider" as const,
  };
  const adapter = {
    book: async () => {
      throw Error("unused");
    },
    checkStatus: async () => {
      calls++;
      return { found: false };
    },
  };
  const first = await reconcileCourierBooking(input, "owner", {
    customAdapter: adapter,
  });
  const repeated = await reconcileCourierBooking(input, "owner", {
    customAdapter: adapter,
  });
  assert.equal(repeated.bookingId, first.bookingId);
  assert.equal(calls, 1);
});
test("R7C recovery: global key collision across orders rolls back the losing intent before any second submission", async () => {
  const a = await fixture(),
    b = await fixture(),
    key = randomUUID();
  let calls = 0;
  const mock = new MockCourierAdapter();
  const adapter = {
    book: async (r: any) => {
      calls++;
      return mock.book(r);
    },
    checkStatus: async () => ({ found: false }),
  };
  const results = await Promise.allSettled(
    [a, b].map((o) =>
      initiateCourierBooking(
        { ...request(o.id), idempotencyKey: key },
        "orders",
        { customAdapter: adapter },
      ),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(calls, 1);
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS n FROM courier_bookings WHERE order_id=ANY($1::text[])",
        [[a.id, b.id]],
      )
    ).rows[0].n,
    1,
  );
  assert.equal(
    (
      await query(
        "SELECT count(*)::int AS n FROM courier_booking_commands WHERE key=$1",
        [key],
      )
    ).rows[0].n,
    1,
  );
});
test("R7C recovery: database restart retains unknown state and original receipts cannot reset or retry it", async () => {
  const o = await fixture(),
    v = request(o.id);
  await assert.rejects(() =>
    initiateCourierBooking(v, "orders", {
      customAdapter: new MockCourierAdapter({ mode: "timeout" }),
    }),
  );
  await close();
  await initialize();
  let calls = 0;
  const mock = new MockCourierAdapter();
  const replay = await initiateCourierBooking(v, "orders", {
    customAdapter: {
      book: async (r) => {
        calls++;
        return mock.book(r);
      },
      checkStatus: async () => ({ found: false }),
    },
  });
  assert.equal(replay.bookingState, "outcome_unknown");
  assert.equal(calls, 0);
  await assert.rejects(() =>
    initiateCourierBooking(
      { ...v, idempotencyKey: randomUUID(), expectedRevision: 4 },
      "orders",
      { customAdapter: mock },
    ),
  );
});
test("R7C recovery: receipt replays require current role and payload/actor identity; current carrier rules guard dispatch", async () => {
  const o = await fixture(),
    v = { ...request(o.id), mode: "manual" as const };
  const started = await initiateCourierBooking(v, "orders");
  await assert.rejects(() =>
    initiateCourierBooking({ ...v, provider: "pathao" }, "orders"),
  );
  await assert.rejects(() => initiateCourierBooking(v, "owner"));
  await query("UPDATE users SET role='inventory' WHERE id='orders'");
  try {
    await assert.rejects(
      () => initiateCourierBooking(v, "orders"),
      /Forbidden/,
    );
  } finally {
    await query("UPDATE users SET role='orders' WHERE id='orders'");
  }
  await query("UPDATE products SET delivery_rules=$1 WHERE id=$2", [
    JSON.stringify({ couriers: ["pathao"] }),
    o.product,
  ]);
  const confirmed = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: started.reviewRevision,
      action: "confirm",
      reference: "TRUTHFUL-LATE-REFERENCE",
      expectedShipment: {},
      outcomeVerified: true,
    },
    "orders",
  );
  await assert.rejects(
    () => updateOrder(o.id, "shipped", "orders", confirmed.reviewRevision),
    /incompatible/,
  );
});

test("R7C recovery: ordinary reference confirmation cannot clear an inherited cancellation fence", async () => {
  const o = await fixture();
  const start = await initiateCourierBooking(
    { ...request(o.id), mode: "manual" },
    "orders",
  );
  await query(
    "UPDATE courier_bookings SET booking_state='cancel_requested' WHERE id=$1",
    [start.bookingId],
  );
  await assert.rejects(() =>
    reconcileCourierBooking(
      {
        orderId: o.id,
        expectedRevision: start.reviewRevision,
        action: "confirm",
        reference: "MUST-NOT-REOPEN",
        outcomeVerified: true,
        expectedShipment: {},
      },
      "orders",
    ),
  );
  assert.equal(
    (await getLatestBooking({ query }, o.id)).booking_state,
    "cancel_requested",
  );
  const legacy = await fixture();
  const original = {
    provider: "unverified-legacy",
    courier: "External legacy carrier",
    reference: "LEGACY-CANCEL-REF",
    cost: 0,
  };
  await query("UPDATE orders SET shipment=$1 WHERE id=$2", [
    JSON.stringify(original),
    legacy.id,
  ]);
  const pause = await reconcileCourierBooking(
    {
      orderId: legacy.id,
      expectedRevision: 3,
      action: "legacy_cancel_prepare",
      expectedShipment: original,
      reason: "Pause dispatch before verifying old external booking",
    },
    "owner",
  );
  assert.equal(pause.bookingState, "cancel_requested");
  const booking = await getLatestBooking({ query }, legacy.id);
  await assert.rejects(
    () =>
      reconcileCourierBooking(
        {
          orderId: legacy.id,
          expectedRevision: pause.reviewRevision,
          action: "cancel_resume",
          bookingId: booking.id,
          expectedShipment: original,
          outcomeVerified: true,
          reason: "Ordinary staff cannot remove supervisor pause",
        },
        "orders",
      ),
    /Forbidden/,
  );
  const resumed = await reconcileCourierBooking(
    {
      orderId: legacy.id,
      expectedRevision: pause.reviewRevision,
      action: "cancel_resume",
      bookingId: booking.id,
      expectedShipment: original,
      outcomeVerified: true,
      reason:
        "Supervisor independently verified existing booking remains active",
    },
    "owner",
  );
  assert.equal(resumed.bookingState, "manually_recorded");
  assert.deepEqual(
    (await query("SELECT shipment FROM orders WHERE id=$1", [legacy.id]))
      .rows[0].shipment,
    original,
  );
});

test("R7C recovery: typed rejection permits only deliberate retry; duplicate and server failures stay unknown", async () => {
  for (const mode of [
    "validation_error",
    "duplicate",
    "server_error",
  ] as const) {
    const o = await fixture(),
      v = request(o.id);
    await assert.rejects(() =>
      initiateCourierBooking(v, "orders", {
        customAdapter: new MockCourierAdapter({ mode }),
      }),
    );
    const b = await getLatestBooking({ query }, o.id);
    assert.equal(
      b.booking_state,
      mode === "validation_error" ? "known_rejected" : "outcome_unknown",
    );
    const state = (
      await query("SELECT status,payment FROM orders WHERE id=$1", [o.id])
    ).rows[0];
    assert.equal(state.status, "ready");
    assert.equal(state.payment, "pending");
    const retry = { ...v, idempotencyKey: randomUUID(), expectedRevision: 4 };
    if (mode === "validation_error")
      assert.equal(
        (
          await initiateCourierBooking(retry, "orders", {
            customAdapter: new MockCourierAdapter(),
          })
        ).bookingState,
        "confirmed",
      );
    else
      await assert.rejects(() =>
        initiateCourierBooking(retry, "orders", {
          customAdapter: new MockCourierAdapter(),
        }),
      );
  }
});
test("R7C recovery: cancellation-pause/dispatch and manual-intent/Hold races each have one revision winner", async () => {
  const o = await fixture();
  const book = await initiateCourierBooking(
    { ...request(o.id), mode: "manual" },
    "orders",
  );
  const confirm = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: book.reviewRevision,
      action: "confirm",
      reference: "RACE-REFERENCE",
      expectedShipment: {},
      outcomeVerified: true,
    },
    "orders",
  );
  const b = await getLatestBooking({ query }, o.id),
    shipment = (await query("SELECT shipment FROM orders WHERE id=$1", [o.id]))
      .rows[0].shipment;
  const before = (
    await query("SELECT stock,reserved FROM products WHERE id=$1", [o.product])
  ).rows[0];
  const raced = await Promise.allSettled([
    reconcileCourierBooking(
      {
        orderId: o.id,
        expectedRevision: confirm.reviewRevision,
        action: "cancel_prepare",
        bookingId: b.id,
        expectedShipment: shipment,
        reason: "Pause before externally attempting cancellation",
      },
      "owner",
    ),
    updateOrder(o.id, "shipped", "orders", confirm.reviewRevision),
  ]);
  assert.equal(raced.filter((r) => r.status === "fulfilled").length, 1);
  const after = (
    await query("SELECT stock,reserved FROM products WHERE id=$1", [o.product])
  ).rows[0];
  const row = (await query("SELECT status FROM orders WHERE id=$1", [o.id]))
    .rows[0];
  assert.equal(
    after.stock,
    before.stock - (row.status === "shipped" ? 500 : 0),
  );
  assert.equal(
    after.reserved,
    before.reserved - (row.status === "shipped" ? 500 : 0),
  );
  const other = await fixture();
  const outcomes = await Promise.allSettled([
    initiateCourierBooking({ ...request(other.id), mode: "manual" }, "orders"),
    reviewOrder(
      other.id,
      {
        action: "hold",
        expectedRevision: 3,
        reason: "Concurrent hold must serialize with booking",
      },
      "orders",
    ),
  ]);
  assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    (await query("SELECT reserved FROM products WHERE id=$1", [other.product]))
      .rows[0].reserved,
    500,
  );
});
test("R7C recovery: late legacy reference reconciliation preserves already-recorded pickup evidence", async () => {
  const o = await fixture();
  const book = await initiateCourierBooking(
    { ...request(o.id), mode: "manual" },
    "orders",
  );
  const confirm = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: book.reviewRevision,
      action: "confirm",
      reference: "EARLY-REFERENCE",
      expectedShipment: {},
      outcomeVerified: true,
    },
    "orders",
  );
  await updateOrder(o.id, "shipped", "orders", confirm.reviewRevision);
  let row = (await query("SELECT * FROM orders WHERE id=$1", [o.id])).rows[0];
  await transactionFixture(async (db) => {
    await recordFixtureShipment(
      db,
      row,
      {
        ...row.shipment,
        status: "dispatched",
        dispatched_at: "2026-01-01T00:00:00.000Z",
      },
      "orders",
    );
  });
  row = (await query("SELECT * FROM orders WHERE id=$1", [o.id])).rows[0];
  await query(
    "UPDATE courier_bookings SET booking_state='reconciliation_required' WHERE id=$1",
    [book.bookingId],
  );
  const result = await reconcileCourierBooking(
    {
      orderId: o.id,
      expectedRevision: row.review_revision,
      action: "confirm",
      reference: "LATE-VERIFIED-REFERENCE",
      expectedShipment: row.shipment,
      outcomeVerified: true,
    },
    "owner",
  );
  assert.equal(result.bookingState, "manually_recorded");
  const saved = (
    await query("SELECT shipment,status,payment FROM orders WHERE id=$1", [
      o.id,
    ])
  ).rows[0];
  assert.equal(saved.shipment.status, "dispatched");
  assert.equal(saved.shipment.dispatched_at, "2026-01-01T00:00:00.000Z");
  assert.equal(saved.status, "shipped");
  assert.equal(saved.payment, "pending");
});
