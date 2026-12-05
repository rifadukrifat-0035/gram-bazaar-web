import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { createOrder } from "../lib/orders";
import {
  orderPage,
  financialReport,
  exportOrders,
  csvCell,
  customerRecord,
  trafficAggregates,
} from "../lib/reporting";
import { GET, POST } from "../../frontend/app/api/[...path]/route";
let dir: string;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-r5-reporting-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query("INSERT INTO categories VALUES('test','Test','নমুনা')");
  await query(
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock) VALUES('item','item','Item','নমুনা','Test','নমুনা','test',50000,30000,100000000)",
  );
  for (const role of ["owner", "orders", "inventory", "customer"]) {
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
    JSON.stringify({
      home: { enabled: true, base: 10000, extra: 2000 },
      hub: { enabled: true, base: 5000, extra: 1000 },
      hubs: ["Test"],
    }),
  ]);
  await query(
    `INSERT INTO orders(id,token_hash,request_key,request_hash,user_id,customer,items,subtotal,shipping,total,cost,status,payment,method,created_at) SELECT 'GB-LARGE-'||lpad(n::text,4,'0'),'private-hash','key-'||n,'hash','customer','{"name":"Sensitive customer","phone":"01700000000","address":"Private address","district":"Dhaka"}','[]',10000,2000,12000,6000,'awaiting','pending','home',CASE WHEN n=1 THEN NULL ELSE '2026-11-01 00:00:00.123456+00'::timestamptz END FROM generate_series(1,605) n`,
  );
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
});
const url = (q = "") => new URL("http://localhost/api/admin/orders?" + q);
async function get(route: string, role = "owner") {
  return GET(
    new Request("http://localhost/api/" + route, {
      headers: { Cookie: "gram_session=" + role },
    }),
    { params: Promise.resolve({ path: route.split("?")[0].split("/") }) },
  );
}
test("large histories use stable microsecond/tie/null keysets beyond the old 500-order limit", async () => {
  const ids = new Set<string>();
  let before: string | null = null;
  do {
    const page = await orderPage(
      url("limit=100" + (before ? "&before=" + before : "")),
    );
    for (const item of page.items) {
      assert(!ids.has(item.id));
      ids.add(item.id);
      assert(!JSON.stringify(item).includes("Private address"));
      assert(!Object.hasOwn(item, "items"));
    }
    before = page.nextCursor;
  } while (before);
  assert.equal(ids.size, 605);
  assert(ids.has("GB-LARGE-0001"));
  const p = await orderPage(url("limit=2"));
  await assert.rejects(
    orderPage(url("limit=2&status=delivered&before=" + p.nextCursor)),
    /Invalid page/,
  );
  await assert.rejects(orderPage(url("limit=101")));
  await assert.rejects(orderPage(url("from=2026-12-01&to=2026-01-01")));
});
test("combined filters parameterize untrusted search and owned history cannot cross accounts", async () => {
  const page = await orderPage(
    url(
      "search=GB-LARGE-0605&status=awaiting&payment=pending&method=home&from=2026-11-01&to=2026-11-01",
    ),
  );
  assert.equal(page.items.length, 1);
  assert.equal((await orderPage(url("search=' OR true --"))).items.length, 0);
  assert.equal((await orderPage(url(), { userId: "owner" })).items.length, 0);
  const owned = await orderPage(url(), { userId: "customer" });
  assert.equal(owned.items.length, 25);
  assert(!JSON.stringify(owned).includes("private-hash"));
});
test("financial definitions exclude returns and cancellation and preserve exact Dhaka boundaries and unknown costs", async () => {
  const data = [
    [
      "delivered",
      "settled",
      "2026-11-03T17:59:59Z",
      { cost: 3000, costRecorded: true },
    ],
    ["delivered", "collected", "2026-11-03T18:00:00Z", { cost: 9000 }],
    ["returned", "refunded", "2026-11-03T18:01:00Z", {}],
    ["cancelled", "pending", "2026-11-03T18:02:00Z", {}],
    ["confirmed", "pending", "2026-11-03T18:03:00Z", {}],
  ];
  for (let i = 0; i < data.length; i++) {
    const [status, payment, time, shipment] = data[i];
    await query(
      "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,cost,status,payment,method,shipment,created_at,cost_items) VALUES($1,'private',$1,'hash','{}','[]',10000,2000,12000,6000,$2,$3,'home',$4,$5,$6)",
      [
        "GB-FIN-" + i,
        status,
        payment,
        JSON.stringify(shipment),
        time,
        i === 1
          ? JSON.stringify([
              {
                id: "item",
                category: "test",
                en: "Item",
                grams: 500,
                revenue: 10000,
                cost: 6000,
              },
            ])
          : null,
      ],
    );
  }
  const report = await financialReport(url("search=GB-FIN-"));
  assert.equal(report.totals.orders, 5);
  assert.equal(report.totals.gross_product_sales, 30000);
  assert.equal(report.totals.delivered_product_revenue, 20000);
  assert.equal(report.totals.pending_cod, 12000);
  assert.equal(report.totals.collected_cod, 12000);
  assert.equal(report.totals.settled_cod, 12000);
  assert.equal(report.totals.returned_orders, 1);
  assert.equal(report.totals.refund_marked_orders, 1);
  assert.equal(report.totals.recorded_shipping_cost, 3000);
  assert.equal(report.totals.shipping_cost_unknown_orders, 4);
  assert.equal(report.totals.legacy_product_cost_breakdown_unknown, 1);
  assert.equal(report.refundCashAmount, null);
  assert.equal(report.products[0].snapshotted_product_cost, 6000);
  const day = await financialReport(
    url("search=GB-FIN-&from=2026-11-04&to=2026-11-04"),
  );
  assert.equal(day.totals.orders, 4);
  assert.equal(day.totals.settled_cod, 0);
  assert.equal(day.totals.delivered_product_revenue, 10000);
});
test("CSV exports actual filtered values and units, excludes contact data and neutralizes leading whitespace formulas", async () => {
  for (const v of ["=SUM(A1)", " +2", "\t@cmd", "\r-1"])
    assert(csvCell(v).startsWith("\"'"));
  assert.equal(csvCell('A "quoted"'), '"A ""quoted"""');
  const csv = await exportOrders(url("search=GB-FIN-&status=delivered"));
  assert.equal(csv.split("\r\n").length, 3);
  assert(csv.includes("12000"));
  assert(csv.includes("poisha"));
  assert(csv.includes("Asia/Dhaka"));
  assert(!csv.includes("Sensitive customer"));
  assert(!csv.includes("01700000000"));
  assert(!csv.includes("GB-FIN-2"));
  await query(
    "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,status,method) SELECT 'GB-EXPORT-'||n,'x','export-'||n,'x','{}','[]',0,0,0,'awaiting','home' FROM generate_series(1,1001) n",
  );
  await assert.rejects(exportOrders(url("search=GB-EXPORT-")), /1000 orders/);
});
test("customer contact lookup is exact normalized bounded and totals cover all orders", async () => {
  const record = await customerRecord(url("phone=%2B8801700000000"));
  assert.equal(record.summary.orders, 605);
  assert.equal(record.items.length, 25);
  assert(record.nextCursor);
  assert.equal(record.phone, "01700000000");
  await assert.rejects(customerRecord(url("phone=017")));
  assert.equal(
    (await customerRecord(url("phone=01800000000"))).summary.orders,
    0,
  );
});
test("report and CSV require owner/admin and orders staff cannot read customer notes", async () => {
  for (const route of [
    "admin/reports",
    "admin/orders/export",
    "admin/customers?phone=01700000000",
  ])
    for (const role of ["orders", "inventory", "customer"])
      assert.equal((await get(route, role)).status, 403);
  assert.equal((await get("admin/orders?versioned=1", "orders")).status, 200);
  assert.equal(
    (await get("admin/orders?versioned=1", "inventory")).status,
    403,
  );
  const response = await get("admin/orders/export?search=GB-FIN-0");
  assert.match(response.headers.get("Content-Type")!, /csv/);
  assert((await response.text()).includes("GB-FIN-0"));
});
test("new private cost snapshots survive catalogue changes without leaking into tracking or account views", async () => {
  const token = randomUUID() + randomUUID();
  const order = await createOrder(
    {
      key: randomUUID(),
      token,
      items: [{ id: "item", quantity: 1, weight: 500 }],
      customer: {
        name: "Cost snapshot",
        phone: "01700000000",
        district: "Dhaka",
        division: "Dhaka",
        address: "Disposable snapshot address",
      },
      method: "home",
      accepted: true,
    },
    "customer",
  );
  const stored = (
    await query("SELECT cost_items,items FROM orders WHERE id=$1", [order.id])
  ).rows[0];
  assert.equal(stored.cost_items[0].cost, 15000);
  assert.equal(stored.cost_items[0].category, "test");
  assert(!Object.hasOwn(stored.items[0], "cost"));
  await query("UPDATE products SET cost=90000 WHERE id='item'");
  assert.equal(
    (await query("SELECT cost_items FROM orders WHERE id=$1", [order.id]))
      .rows[0].cost_items[0].cost,
    15000,
  );
  const response = await POST(
    new Request("http://localhost/api/track", {
      method: "POST",
      headers: {
        Origin: "http://localhost",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: order.id, token }),
    }),
    { params: Promise.resolve({ path: ["track"] }) },
  );
  assert.equal(response.status, 200);
  const publicData = await response.text();
  assert(!publicData.includes("cost_items"));
  assert(!publicData.includes("15000"));
});
test("SQL analytics counts consenting pageview sessions and matching completed sessions without fake visitors", async () => {
  for (const [id, session, kind] of [
    ["1", "session-a", "pageview"],
    ["2", "session-a", "pageview"],
    ["3", "session-a", "completed"],
    ["4", "session-b", "completed"],
    ["5", "session-c", "cart"],
  ])
    await query(
      "INSERT INTO events(id,session,kind,path,source) VALUES($1,$2,$3,'/en','direct')",
      [id, session, kind],
    );
  const result = await trafficAggregates();
  assert.equal(result.traffic.today, 1);
  assert.equal(result.traffic.todayViews, 2);
  assert.equal(result.traffic.completed, 2);
  assert.equal(result.traffic.conversion, 100);
  assert.equal(result.traffic.sources[0][1], 2);
});

test("adversarial delivered orders with refunded payment never remain in sales or product breakdown", async () => {
  await query(
    "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,cost,status,payment,method,cost_items) VALUES('GB-REFUND-PAYMENT','x','payment-refund','x','{}','[]',10000,2000,12000,6000,'delivered','refunded','home',$1)",
    [
      JSON.stringify([
        {
          id: "numeric",
          category: "test",
          en: "Numeric",
          grams: 500,
          revenue: 10000,
          cost: 6000,
        },
      ]),
    ],
  );
  const r = await financialReport(url("search=GB-REFUND-PAYMENT"));
  assert.equal(r.totals.orders, 1);
  assert.equal(r.totals.gross_product_sales, 0);
  assert.equal(r.totals.delivered_product_revenue, 0);
  assert.equal(r.totals.delivered_product_cost, 0);
  assert.equal(r.totals.refund_marked_orders, 1);
  assert.equal(r.products.length, 0);
  assert.equal(r.daily[0].delivered_product_revenue, 0);
  await query("UPDATE orders SET customer=$1 WHERE id='GB-REFUND-PAYMENT'", [
    JSON.stringify({ phone: "01900000000" }),
  ]);
  const customer = await customerRecord(url("phone=01900000000"));
  assert.equal(customer.summary.delivered, 1);
  assert.equal(customer.summary.delivered_value, 0);
});

test("numeric-looking product snapshot text remains text and actual CSV export protects courier formulas", async () => {
  await query(
    "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,cost,status,payment,method,cost_items,shipment) VALUES('GB-NUMERIC','x','numeric','x','{}','[]',100,20,120,60,'delivered','pending','home',$1,$2)",
    [
      JSON.stringify([
        {
          id: "123",
          category: "789",
          en: "456",
          grams: 500,
          revenue: 100,
          cost: 60,
        },
      ]),
      JSON.stringify({ courier: ' \t=HYPERLINK("unsafe")' }),
    ],
  );
  const report = await financialReport(url("search=GB-NUMERIC"));
  assert.equal(report.products[0].product_id, "123");
  assert.equal(report.products[0].name, "456");
  assert.equal(report.products[0].category, "789");
  assert.equal(report.products[0].snapshotted_product_cost, 60);
  const csv = await exportOrders(url("search=GB-NUMERIC"));
  assert(csv.includes('"\' \t=HYPERLINK(""unsafe"")"'));
});

test("Dhaka date filters are independent of a daylight-saving database session timezone", async () => {
  for (const [id, time] of [
    ["GB-TZ-IN", "2026-11-01T17:59:59Z"],
    ["GB-TZ-OUT", "2026-11-01T18:00:00Z"],
  ])
    await query(
      "INSERT INTO orders(id,token_hash,request_key,request_hash,customer,items,subtotal,shipping,total,status,method,created_at) VALUES($1,'x',$1,'x','{}','[]',100,20,120,'awaiting','home',$2)",
      [id, time],
    );
  await query("SET TIME ZONE 'America/New_York'");
  try {
    const report = await financialReport(
      url("search=GB-TZ-&from=2026-11-01&to=2026-11-01"),
    );
    assert.equal(report.totals.orders, 1);
    const page = await orderPage(
      url("search=GB-TZ-&from=2026-11-01&to=2026-11-01"),
    );
    assert.deepEqual(
      page.items.map((r: any) => r.id),
      ["GB-TZ-IN"],
    );
  } finally {
    await query("SET TIME ZONE 'UTC'");
  }
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const start = new Date(today + "T00:00:00+06:00").getTime() - 29 * 86400000;
  await query("SET TIME ZONE 'America/New_York'");
  try {
    const count = (await trafficAggregates()).traffic.month;
    for (const [id, time] of [
      ["tz-in", start],
      ["tz-out", start - 1],
    ] as const)
      await query(
        "INSERT INTO events(id,session,kind,path,source,created_at) VALUES($1,$1,'pageview','/en','direct',$2)",
        [id, new Date(time).toISOString()],
      );
    assert.equal((await trafficAggregates()).traffic.month, count + 1);
  } finally {
    await query("SET TIME ZONE 'UTC'");
  }
});
