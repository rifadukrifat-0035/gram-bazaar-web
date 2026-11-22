import { setRuntimeScope } from "./runtime-scope";
import { publicTracking } from "./tracking";
import { hasRuntimeTrackingProjection, trackingFields } from "./tracking-query";
import { assertCourierVisibility as assertBookingVisibility } from "./courier-safety";
import { publicOrderItems, publicOrderHistory } from "./public-order";
import { z } from "@/lib/zod-config";
import { query, transaction } from "./db";
import { phone, transitions } from "./domain";
import {
  cursorScope,
  decodeCursor,
  encodeCursor,
  cursorTimeSql,
} from "./keyset";
const day = z.iso.date();
export function orderFilters(url: URL) {
  const p = url.searchParams;
  const f = {
    search: z
      .string()
      .trim()
      .max(100)
      .parse(p.get("search") ?? ""),
    status: z
      .enum(Object.keys(transitions) as [string, ...string[]])
      .optional()
      .parse(p.get("status") ?? undefined),
    booking: z
      .enum([
        "unresolved",
        "booking_requested",
        "processing",
        "outcome_unknown",
        "reconciliation_required",
        "confirmed",
        "manually_recorded",
        "known_rejected",
        "cancel_confirmed",
      ])
      .optional()
      .parse(p.get("booking") ?? undefined),
    review: z
      .enum(["pending", "approved", "hold", "rejected", "legacy"])
      .optional()
      .parse(p.get("review") ?? undefined),
    payment: z
      .enum(["pending", "collected", "settled", "refunded"])
      .optional()
      .parse(p.get("payment") ?? undefined),
    method: z
      .enum(["home", "hub"])
      .optional()
      .parse(p.get("method") ?? undefined),
    courier: z
      .string()
      .trim()
      .max(80)
      .parse(p.get("courier") ?? ""),
    from: day.optional().parse(p.get("from") ?? undefined),
    to: day.optional().parse(p.get("to") ?? undefined),
  };
  if (f.from && f.to && f.from > f.to)
    throw new Error("Start date must be on or before end date");
  return f;
}
export function orderWhere(
  url: URL,
  extra: { userId?: string; phone?: string } = {},
  privateProjection = false,
) {
  const filters = orderFilters(url),
    args: unknown[] = [],
    clauses: string[] = [];
  const bind = (v: unknown) => {
    args.push(v);
    return "$" + args.length;
  };
  if (filters.search) {
    const q = bind(filters.search);
    clauses.push(
      `(strpos(lower(id),lower(${q}))>0 OR strpos(lower(customer->>'name'),lower(${q}))>0 OR strpos(customer->>'phone',${q})>0)`,
    );
  }
  for (const [column, value] of [
    ["status", filters.status],
    ["review_status", filters.review],
    ["payment", filters.payment],
    ["method", filters.method],
    ["shipment->>'courier'", filters.courier],
  ] as const)
    if (value) clauses.push(column + "=" + bind(value));
  if (filters.booking) {
    const states =
      filters.booking === "unresolved"
        ? [
            "booking_requested",
            "processing",
            "outcome_unknown",
            "reconciliation_required",
            "cancel_unknown",
            "cancel_failed",
            "cancel_requested",
          ]
        : [filters.booking];
    clauses.push(
      `EXISTS(SELECT 1 FROM ${privateProjection ? "gram_runtime_private.tracking_bookings" : "public.courier_bookings"} cb WHERE cb.order_id=orders.id AND cb.booking_state=ANY(${bind(states)}::text[]))`,
    );
  }
  if (filters.from)
    clauses.push(
      "created_at>=" + bind(filters.from + "T00:00:00+06:00") + "::timestamptz",
    );
  if (filters.to)
    clauses.push(
      "created_at<(" +
        bind(filters.to + "T00:00:00+06:00") +
        "::timestamptz+interval '24 hours')",
    );
  if (extra.userId) clauses.push("user_id=" + bind(extra.userId));
  if (extra.phone) clauses.push("customer->>'phone'=" + bind(extra.phone));
  return { filters, args, clauses, bind };
}
export async function orderPage(
  url: URL,
  extra: { userId?: string; phone?: string } = {},
) {
  const limit = z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .parse(url.searchParams.get("limit") ?? 25);
  const privateProjection = await hasRuntimeTrackingProjection();
  const { filters, args, clauses, bind } = orderWhere(url, extra, privateProjection),
    scope = cursorScope("orders", { filters, ...extra });
  if (filters.booking && extra.userId) throw new Error("Forbidden");
  if (filters.booking) await assertBookingVisibility({ query });
  const token = url.searchParams.get("before");
  if (token) {
    const c = decodeCursor(token, scope);
    clauses.push(
      `(COALESCE(created_at,'-infinity'),id)<(COALESCE(${bind(c.time)}::timestamptz,'-infinity'),${bind(c.id)})`,
    );
  }
  const fields = extra.userId
    ? `id,items,total,status,payment,history,review_status,created_at,${trackingFields(privateProjection)}`
    : "id,jsonb_build_object('name',customer->>'name','phone',customer->>'phone','district',customer->>'district') AS customer,total,status,payment,method,review_status,created_at";
  const rows = (
    await query(
      `SELECT ${fields},${cursorTimeSql("created_at")} AS cursor_time FROM orders ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY COALESCE(created_at,'-infinity') DESC,id DESC LIMIT ${bind(limit + 1)}`,
      args,
    )
  ).rows;
  const items = rows.slice(0, limit),
    last = items.at(-1);
  return {
    items: items.map(({ cursor_time, review_history, tracking_bookings, tracking_shipments, ...r }: any) =>
      extra.userId
        ? {
            ...r,
            items: publicOrderItems(r.items),
            history: publicOrderHistory(r.history),
            tracking: publicTracking({ ...r, review_history, tracking_bookings, tracking_shipments }),
          }
        : r,
    ),
    nextCursor:
      rows.length > limit && last
        ? encodeCursor(scope, last.cursor_time, last.id)
        : null,
  };
}
const numberRow = (row: any) =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => {
      if (
        ["day", "name", "product_id", "category"].includes(k) ||
        typeof v !== "string" ||
        !/^\d+$/.test(v)
      )
        return [k, v];
      const n = Number(v);
      if (!Number.isSafeInteger(n))
        throw new Error("Report exceeds supported exact numeric range");
      return [k, n];
    }),
  );
export async function financialReport(url: URL) {
  if (orderFilters(url).booking) await assertBookingVisibility({ query });
  const { filters, args, clauses } = orderWhere(url, {}, await hasRuntimeTrackingProjection()),
    where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
  // A repeatable-read snapshot keeps all sections consistent during concurrent order edits.
  return transaction(async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    const totals = numberRow(
      (
        await db.query(
          `SELECT count(*) AS orders,COALESCE(sum(subtotal) FILTER(WHERE status NOT IN ('cancelled','returned','refunded') AND payment<>'refunded'),0) AS gross_product_sales,COALESCE(sum(subtotal) FILTER(WHERE status='delivered' AND payment<>'refunded'),0) AS delivered_product_revenue,COALESCE(sum(shipping) FILTER(WHERE status='delivered' AND payment<>'refunded'),0) AS delivered_shipping_charged,COALESCE(sum(cost) FILTER(WHERE status='delivered' AND payment<>'refunded'),0) AS delivered_product_cost,COALESCE(sum(total) FILTER(WHERE payment='pending' AND status NOT IN ('cancelled','returned','refunded') AND payment<>'refunded'),0) AS pending_cod,COALESCE(sum(total) FILTER(WHERE payment='collected'),0) AS collected_cod,COALESCE(sum(total) FILTER(WHERE payment='settled'),0) AS settled_cod,count(*) FILTER(WHERE status='returned') AS returned_orders,count(*) FILTER(WHERE status='refunded' OR payment='refunded') AS refund_marked_orders,COALESCE(sum(CASE WHEN shipment->>'costRecorded'='true' AND shipment->>'cost' ~ '^[0-9]{1,10}$' THEN (shipment->>'cost')::bigint ELSE 0 END),0) AS recorded_shipping_cost,count(*) FILTER(WHERE shipment->>'costRecorded'='true' AND shipment->>'cost' ~ '^[0-9]{1,10}$') AS shipping_cost_known_orders,count(*) FILTER(WHERE NOT COALESCE(shipment->>'costRecorded'='true' AND shipment->>'cost' ~ '^[0-9]{1,10}$',false)) AS shipping_cost_unknown_orders,count(*) FILTER(WHERE status='delivered' AND payment<>'refunded' AND cost_items IS NULL) AS legacy_product_cost_breakdown_unknown FROM orders ${where}`,
          args,
        )
      ).rows[0],
    );
    const byStatus = (
      await db.query(
        `SELECT status,count(*)::int AS count FROM orders ${where} GROUP BY status ORDER BY status`,
        args,
      )
    ).rows;
    const daily = (
      await db.query(
        `SELECT (created_at AT TIME ZONE 'Asia/Dhaka')::date::text AS day,count(*) AS orders,COALESCE(sum(subtotal) FILTER(WHERE status='delivered' AND payment<>'refunded'),0) AS delivered_product_revenue FROM orders ${where} GROUP BY day ORDER BY day DESC NULLS LAST LIMIT 90`,
        args,
      )
    ).rows.map(numberRow);
    const products = (
      await db.query(
        `SELECT i->>'id' AS product_id,i->>'category' AS category,i->>'en' AS name,sum((i->>'revenue')::bigint) AS delivered_product_revenue,sum((i->>'cost')::bigint) AS snapshotted_product_cost,sum((i->>'grams')::bigint) AS grams FROM orders CROSS JOIN LATERAL jsonb_array_elements(COALESCE(cost_items,'[]')) i ${where ? where + " AND" : "WHERE"} status='delivered' AND payment<>'refunded' GROUP BY i->>'id',i->>'category',i->>'en' ORDER BY delivered_product_revenue DESC,product_id,category,name LIMIT 100`,
        args,
      )
    ).rows.map(numberRow);
    return {
      filters,
      totals,
      byStatus,
      daily,
      products,
      limits: { daily: 90, products: 100 },
      refundCashAmount: null,
      overheadExpenses: null,
      timezone: "Asia/Dhaka",
      moneyUnit: "poisha",
    };
  });
}
export function csvCell(value: unknown) {
  const s = String(value ?? "");
  return (
    '"' +
    (/^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" + s : s).replace(/"/g, '""') +
    '"'
  );
}
export async function exportOrders(url: URL) {
  if (orderFilters(url).booking) await assertBookingVisibility({ query });
  const { args, clauses } = orderWhere(url, {}, await hasRuntimeTrackingProjection());
  const rows = (
    await query(
      `SELECT id,status,payment,method,shipment->>'courier' AS courier,subtotal,shipping,total,${cursorTimeSql("created_at")} AS created_utc FROM orders ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY COALESCE(created_at,'-infinity') DESC,id DESC LIMIT 1001`,
      args,
    )
  ).rows;
  if (rows.length > 1000)
    throw new Error(
      "Export exceeds 1000 orders; narrow the date or status filters",
    );
  const keys = [
    "id",
    "status",
    "payment",
    "method",
    "courier",
    "subtotal",
    "shipping",
    "total",
    "created_utc",
  ];
  return (
    "\ufeff" +
    [
      [
        "Order",
        "Status",
        "Payment",
        "Method",
        "Courier",
        "Product subtotal (poisha)",
        "Shipping charged (poisha)",
        "Total (poisha)",
        "Created (UTC; business filters Asia/Dhaka)",
      ],
      ...rows.map((r: any) => keys.map((k) => r[k])),
    ]
      .map((r) => r.map(csvCell).join(","))
      .join("\r\n")
  );
}
export async function customerRecord(url: URL) {
  const normalized = phone.parse(url.searchParams.get("phone"));
  setRuntimeScope({ resource: normalized });
  const page = await orderPage(url, { phone: normalized });
  const summary = (
    await query(
      "SELECT count(*)::int AS orders,count(*) FILTER(WHERE status='delivered')::int AS delivered,count(*) FILTER(WHERE status='returned')::int AS returned,COALESCE(sum(total) FILTER(WHERE status='delivered' AND payment<>'refunded'),0)::text AS delivered_value FROM orders WHERE customer->>'phone'=$1",
      [normalized],
    )
  ).rows[0];
  const note =
    (
      await query("SELECT note FROM customer_notes WHERE phone=$1", [
        normalized,
      ])
    ).rows[0]?.note ?? "";
  return { phone: normalized, summary: numberRow(summary), note, ...page };
}
export async function trafficAggregates() {
  const cutoff =
    "date_trunc('day',now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka'";
  const window = `created_at>=(${cutoff})-interval '696 hours'`;
  const row = (
    await query(
      `SELECT count(DISTINCT session) FILTER(WHERE kind='pageview' AND created_at>=(${cutoff}))::int AS today,count(DISTINCT session) FILTER(WHERE kind='pageview' AND created_at>=(${cutoff})-interval '144 hours')::int AS week,count(DISTINCT session) FILTER(WHERE kind='pageview')::int AS month,count(*) FILTER(WHERE kind='pageview' AND created_at>=(${cutoff}))::int AS "todayViews",count(*) FILTER(WHERE kind='completed')::int AS completed FROM events WHERE ${window}`,
    )
  ).rows[0];
  const converted = (
    await query(
      `SELECT count(DISTINCT e.session)::int AS count FROM events e WHERE e.kind='completed' AND e.${window} AND EXISTS(SELECT 1 FROM events v WHERE v.session=e.session AND v.kind='pageview' AND v.${window})`,
    )
  ).rows[0].count;
  const sources = (
    await query(
      `SELECT source,count(*)::int AS views FROM events WHERE kind='pageview' AND ${window} GROUP BY source ORDER BY views DESC,source LIMIT 8`,
    )
  ).rows.map((r: any) => [r.source, r.views]);
  const events = (
    await query(
      `SELECT (created_at AT TIME ZONE 'Asia/Dhaka')::date::text AS day,count(*) FILTER(WHERE kind='pageview')::int AS views,count(DISTINCT session)::int AS sessions,count(*) FILTER(WHERE kind='cart')::int AS carts,count(*) FILTER(WHERE kind='checkout')::int AS checkouts FROM events WHERE ${window} GROUP BY day ORDER BY day`,
    )
  ).rows;
  const top = (
    await query(
      `SELECT path,count(*)::int AS views FROM events WHERE kind='pageview' AND ${window} GROUP BY path ORDER BY views DESC,path LIMIT 8`,
    )
  ).rows;
  return {
    traffic: {
      ...row,
      conversion: row.month ? (100 * converted) / row.month : 0,
      sources,
    },
    events,
    top,
  };
}
