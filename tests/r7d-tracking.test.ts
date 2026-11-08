import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { createOrder, reviewOrder, updateOrder } from "../lib/orders";
import { initiateCourierBooking } from "../lib/courier-dispatch";
import { MockCourierAdapter } from "../lib/courier-adapter";
import { publicTracking, trackingLabels, trackingLabel } from "../lib/tracking";
import { publicShipment } from "../lib/shipments";
import { GET, POST } from "../app/api/[...path]/route";
let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r7d-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('r7d','Synthetic','নমুনা')");
  for (const [id, role] of [
    ["staff", "orders"],
    ["a", "customer"],
    ["b", "customer"],
  ]) {
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$1||'@example.test',$1,'unused',$2)",
      [id, role],
    );
    await query(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '1 day')",
      [hash(id), id],
    );
  }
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
async function request(route: string, body?: unknown, session = "") {
  return (body === undefined ? GET : POST)(
    new Request("http://localhost/api/" + route, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
        Cookie: "gram_session=" + session,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ path: route.split("/") }) },
  );
}
async function fixture() {
  const id = randomUUID(),
    token = randomUUID() + randomUUID();
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES($1,$1,'Synthetic','নমুনা','Fixture','নমুনা','r7d',50000,30000,100000)",
    [id],
  );
  return {
    ...(await createOrder(
      {
        key: randomUUID(),
        token,
        items: [{ id, weight: 500, quantity: 1 }],
        customer: {
          name: "Private name",
          phone: "01700000000",
          division: "Dhaka",
          district: "Dhaka",
          address: "Private address",
        },
        method: "home",
        accepted: true,
      },
      "a",
    )),
    token,
  };
}
const stages = (o: any) => o.tracking.events.map((e: any) => e.stage);
test("R7D real guest access and account ownership share allowlisted hold/resume/approval events", async () => {
  const o = await fixture();
  await reviewOrder(
    o.id,
    { action: "hold", expectedRevision: 0, reason: "PRIVATE review reason" },
    "staff",
  );
  await reviewOrder(o.id, { action: "resume", expectedRevision: 1 }, "staff");
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 2,
      checks: { contactVerified: true, productsReady: true },
    },
    "staff",
  );
  const response = await request("track", { id: o.id, token: o.token });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  const body = await response.json();
  assert(stages(body).includes("hold"));
  assert(stages(body).includes("pending"));
  assert(stages(body).includes("approved"));
  assert(!stages(body).includes("shipped"));
  assert(body.tracking.updatedAt);
  assert.equal(body.tracking.live, false);
  for (const secret of [
    "PRIVATE",
    "Private name",
    "Private address",
    "01700000000",
    "review_history",
    "tracking_bookings",
    "tracking_shipments",
    "actor",
    "checks",
    "token_hash",
  ])
    assert(!JSON.stringify(body).includes(secret), secret);
  const a = await (await request("account", undefined, "a")).json();
  assert.deepEqual(
    a.orders.find((r: any) => r.id === o.id).tracking,
    body.tracking,
  );
  const b = await (await request("account", undefined, "b")).json();
  assert(!b.orders.some((r: any) => r.id === o.id));
  assert.equal((await request("account")).status, 403);
  assert.equal(
    (await request("track", { id: o.id, token: "wrong" }, "a")).status,
    404,
  );
  assert.equal((await request("track", { id: o.id })).status, 400);
});
test("R7D actual unknown fixture booking is not dispatch, delivery, GPS or ETA and leaks no raw data", async () => {
  const o = await fixture();
  await reviewOrder(
    o.id,
    {
      action: "approve",
      expectedRevision: 0,
      checks: { contactVerified: true, productsReady: true },
    },
    "staff",
  );
  await updateOrder(o.id, "packing", "staff", 1);
  await updateOrder(o.id, "ready", "staff", 2);
  await assert.rejects(() =>
    initiateCourierBooking(
      {
        orderId: o.id,
        provider: "steadfast",
        expectedRevision: 3,
        idempotencyKey: randomUUID(),
      },
      "staff",
      { customAdapter: new MockCourierAdapter({ mode: "timeout" }) },
    ),
  );
  const data = await (
    await request("track", { id: o.id, token: o.token })
  ).json();
  assert(stages(data).includes("booking_requested"));
  assert(stages(data).includes("outcome_unknown"));
  assert(!stages(data).includes("shipped"));
  for (const key of [
    "latitude",
    "longitude",
    "eta",
    "recipient_snapshot",
    "idempotency_key",
    "error_message",
    "reconciliation_reason",
    "request_hash",
  ])
    assert(!JSON.stringify(data).includes(key), key);
  assert(
    data.tracking.events.every((e: any) =>
      ["internal", "manual"].includes(e.source),
    ),
  );
});
test("R7D historical order does not acquire invented approval or missing intermediate states", () => {
  const t = publicTracking({
    review_status: "legacy",
    created_at: "2020-01-01T00:00:00Z",
    history: [{ status: "delivered", at: "2020-01-03T00:00:00Z" }],
  });
  assert.deepEqual(
    t.events.map((e) => e.stage),
    ["received", "delivered"],
  );
  assert.equal(t.updatedAt, "2020-01-03T00:00:00.000Z");
  assert.deepEqual(
    publicTracking({ history: null, review_history: {}, created_at: null }),
    { events: [], updatedAt: null, live: false },
  );
});
test("R7D malformed and unknown persisted events never become public labels or private fields", () => {
  const data = publicTracking({
    history: [
      null,
      { status: "constructor", at: "2020-01-01" },
      { status: "PRIVATE-SECRET", at: "2020-01-01" },
      { status: "delivered", at: "not-date" },
      { status: "delivered", at: "2999-01-01T00:00:00Z" },
    ],
    review_history: [{ status: "__proto__", at: "2020-01-01" }],
    tracking_bookings: [
      {
        mode: "manual",
        history: [
          {
            state: "outcome_unknown",
            at: "2020-01-01T00:00:00Z",
            actor: "secret",
            reason: "secret",
          },
        ],
      },
    ],
  });
  assert.deepEqual(data.events, [
    {
      stage: "outcome_unknown",
      at: "2020-01-01T00:00:00.000Z",
      source: "manual",
    },
  ]);
});
test("R7D manual shipment failed/returned and cancellation reconciliation retain actual source and timestamps", () => {
  const data = publicTracking({
    tracking_shipments: [
      { status: "failed", at: "2020-01-02T00:00:00Z", notes: "SECRET" },
      { status: "returned", at: "2020-01-04T00:00:00Z" },
    ],
    tracking_bookings: [
      {
        booking_state: "cancel_unknown",
        updated_at: "2020-01-03T00:00:00Z",
        mode: "legacy",
        history: [],
      },
    ],
  });
  assert.deepEqual(
    data.events.map((e) => e.stage),
    ["failed", "cancel_unknown", "returned"],
  );
  assert.equal(data.events[0].source, "manual");
  assert.equal(data.updatedAt, "2020-01-04T00:00:00.000Z");
});
test("R7D every published stage has Bengali and English labels", () => {
  for (const stage of Object.keys(
    trackingLabels,
  ) as (keyof typeof trackingLabels)[]) {
    assert.match(trackingLabel(stage, "bn"), /[\u0980-\u09ff]/);
    assert.match(trackingLabel(stage, "en"), /[A-Za-z]/);
  }
});
test("R7D legacy shipment nested objects cannot leak through customer projection", () => {
  const result = publicShipment({
    courier: { secret: "PRIVATE" },
    reference: ["PRIVATE"],
    status: { secret: "PRIVATE" },
    dispatched_at: { secret: "PRIVATE" },
    cost: 5,
    notes: "PRIVATE",
  });
  assert(!JSON.stringify(result).includes("PRIVATE"));
});
