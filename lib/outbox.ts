import { setRuntimeScope, withinRuntimeScope } from "./runtime-scope";
import { randomUUID } from "node:crypto";
import { z } from "@/lib/zod-config";
import { query, transaction, type DB } from "./db";
import { audit } from "./audit";
import {
  notificationKinds,
  notificationStatuses,
  renderNotification,
  type NotificationKind,
} from "./notification-domain";
import {
  cursorScope,
  decodeCursor,
  encodeCursor,
  cursorTimeSql,
} from "./keyset";
import type { NotificationAdapter } from "./integrations";
export async function enqueueBusinessEvent(
  db: DB,
  event: {
    key: string;
    kind: NotificationKind;
    orderId?: string;
    productId?: string;
    locale?: "bn" | "en";
    customerNotification?: boolean;
  },
) {
  for (const channel of event.customerNotification
    ? ["internal", "email", "sms"]
    : ["internal"]) {
    await db.query(
      "INSERT INTO notification_outbox(id,event_key,kind,order_id,product_id,channel,locale,status,failure_category) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(event_key,channel) DO NOTHING",
      [
        randomUUID(),
        event.key,
        event.kind,
        event.orderId ?? null,
        event.productId ?? null,
        channel,
        event.locale ?? "bn",
        channel === "internal" ? "recorded" : "disabled",
        channel === "internal" ? null : "provider_disabled",
      ],
    );
  }
}
export async function lowStockEvent(
  db: DB,
  input: {
    key: string;
    productId: string;
    before: number;
    after: number;
    threshold: number;
  },
) {
  if (input.before > input.threshold && input.after <= input.threshold)
    await enqueueBusinessEvent(db, {
      key: input.key,
      kind: "low_stock",
      productId: input.productId,
    });
}
function visible(role: string, kind: string) {
  return (
    ["owner", "admin"].includes(role) ||
    (role === "inventory" && kind === "low_stock") ||
    (role === "orders" && kind !== "low_stock")
  );
}
export async function listNotifications(url: URL, role: string) {
  if (!["owner", "admin", "orders", "inventory"].includes(role))
    throw new Error("Forbidden");
  const limit = z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .parse(url.searchParams.get("limit") ?? 25);
  const status = z
    .enum(notificationStatuses)
    .optional()
    .parse(url.searchParams.get("status") ?? undefined);
  const channel = z
    .enum(["internal", "email", "sms"])
    .optional()
    .parse(url.searchParams.get("channel") ?? undefined);
  const kind = z
    .enum(notificationKinds)
    .optional()
    .parse(url.searchParams.get("kind") ?? undefined);
  const scope = cursorScope("outbox", { role, status, channel, kind });
  const token = url.searchParams.get("before"),
    cursor = token ? decodeCursor(token, scope) : null;
  const args: unknown[] = [];
  const clauses: string[] = [];
  const bind = (value: unknown) => {
    args.push(value);
    return "$" + args.length;
  };
  if (role === "inventory") clauses.push("kind='low_stock'");
  if (role === "orders") clauses.push("kind<>'low_stock'");
  for (const [column, value] of [
    ["status", status],
    ["channel", channel],
    ["kind", kind],
  ])
    if (value) clauses.push(column + "=" + bind(value));
  if (cursor)
    clauses.push(
      `(created_at,id)<(COALESCE(${bind(cursor.time)}::timestamptz,'-infinity'),${bind(cursor.id)})`,
    );
  const rows = (
    await query(
      `SELECT id,kind,order_id,product_id,channel,locale,status,attempts,next_attempt_at,failure_category,external_id,acknowledged_at,created_at,${cursorTimeSql("created_at")} AS cursor_time FROM notification_outbox ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY created_at DESC,id DESC LIMIT ${bind(limit + 1)}`,
      args,
    )
  ).rows;
  const page = rows.slice(0, limit),
    last = page.at(-1);
  return {
    items: page.map(({ cursor_time, ...row }: any) => row),
    nextCursor:
      rows.length > limit && last
        ? encodeCursor(scope, last.cursor_time, last.id)
        : null,
    providersEnabled: false,
  };
}
export async function acknowledgeNotification(
  id: string,
  actor: { id: string; role: string },
) {
  return transaction(async (db) => {
    const row = (
      await db.query(
        "SELECT kind FROM notification_outbox WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (!row || !visible(actor.role, row.kind)) throw new Error("Forbidden");
    const changed = await db.query(
      "UPDATE notification_outbox SET acknowledged_at=now(),acknowledged_by=$1,updated_at=now() WHERE id=$2 AND acknowledged_at IS NULL RETURNING id",
      [actor.id, id],
    );
    if (changed.rows.length)
      await audit(db, actor.id, "notification.acknowledged", { id });
    return { ok: true };
  });
}
export async function operationalSweep(days = 7, limit = 50) {
  z.number().int().min(1).max(365).parse(days);
  z.number().int().min(1).max(100).parse(limit);
  return transaction(async (db) => {
    const rows = (
      await db.query(
        "SELECT id,(now() AT TIME ZONE 'Asia/Dhaka')::date::text AS day FROM orders WHERE status='awaiting' AND created_at<now()-($1*interval '1 day') ORDER BY created_at,id LIMIT $2",
        [days, limit],
      )
    ).rows;
    for (const row of rows)
      await enqueueBusinessEvent(db, {
        key: `aging:${row.id}:${row.day}`,
        kind: "aging_review",
        orderId: row.id,
      });
    const products = (
      await db.query(
        "SELECT id,(now() AT TIME ZONE 'Asia/Dhaka')::date::text AS day FROM products WHERE status='active' AND stock-reserved<=threshold ORDER BY id LIMIT $1",
        [limit],
      )
    ).rows;
    for (const product of products)
      await enqueueBusinessEvent(db, {
        key: `stock-review:${product.id}:${product.day}`,
        kind: "low_stock",
        productId: product.id,
      });
    return {
      reviewedOrders: rows.length,
      reviewedProducts: products.length,
      automaticExpiry: false,
    };
  });
}
export async function previewNotification(
  id: string,
  role: string,
  locale: "bn" | "en",
) {
  const row = (
    await query(
      "SELECT kind,order_id,product_id FROM notification_outbox WHERE id=$1",
      [id],
    )
  ).rows[0];
  if (!row || !visible(role, row.kind)) throw new Error("Forbidden");
  if (row.order_id) setRuntimeScope({ order: row.order_id });
  const order = row.order_id
    ? (await query("SELECT id,total FROM orders WHERE id=$1", [row.order_id]))
        .rows[0]
    : {};
  return {
    message: renderNotification(row.kind, locale, {
      ...order,
      productId: row.product_id,
    }),
    locale,
    deliveryEnabled: false,
  };
}
export class ConfirmedNotSent extends Error {
  constructor(public retryable = true) {
    super("Provider confirmed no message was sent");
  }
}
async function recoverExpired(limit: number) {
  return transaction(async (db) => {
    const rows = (
      await db.query(
        "SELECT id FROM notification_outbox WHERE status='processing' AND lease_until<now() ORDER BY lease_until,id FOR UPDATE SKIP LOCKED LIMIT $1",
        [limit],
      )
    ).rows;
    for (const row of rows)
      await db.query(
        "UPDATE notification_outbox SET status='unknown',failure_category='expired_lease_unknown_outcome',updated_at=now() WHERE id=$1",
        [row.id],
      );
    return rows.length;
  });
}
/** No provider is wired by the application/CLI. Adapter injection is for isolated contract tests and future reviewed activation. */
export async function processOutboxBatch(
  options: {
    limit?: number;
    adapter?: NotificationAdapter;
    timeoutMs?: number;
  } = {},
) {
  const limit = z
      .number()
      .int()
      .min(1)
      .max(50)
      .parse(options.limit ?? 20),
    timeoutMs = z
      .number()
      .int()
      .min(1)
      .max(15000)
      .parse(options.timeoutMs ?? 15000);
  const result = {
    processed: 0,
    confirmed: 0,
    disabled: 0,
    retry: 0,
    failed: 0,
    unknown: 0,
    recovered: await recoverExpired(limit),
  };
  for (let index = 0; index < limit; index++) {
    const row = await transaction(async (db) => {
      const item = (
        await db.query(
          "SELECT * FROM notification_outbox WHERE status IN ('pending','retry') AND next_attempt_at<=now() AND attempts<5 AND channel IN ('email','sms') ORDER BY next_attempt_at,created_at,id FOR UPDATE SKIP LOCKED LIMIT 1",
        )
      ).rows[0];
      if (!item) return null;
      if (!options.adapter) {
        await db.query(
          "UPDATE notification_outbox SET status='disabled',failure_category='provider_disabled',updated_at=now() WHERE id=$1",
          [item.id],
        );
        return { ...item, disabled: true };
      }
      const lease = randomUUID();
      await db.query(
        "UPDATE notification_outbox SET status='processing',attempts=attempts+1,lease_token=$1,lease_until=now()+interval '60 seconds',updated_at=now() WHERE id=$2",
        [lease, item.id],
      );
      return { ...item, attempts: item.attempts + 1, lease_token: lease };
    });
    if (!row) break;
    result.processed++;
    if (row.disabled) {
      result.disabled++;
      continue;
    }
    const finish = async (
      status: string,
      category: string | null,
      externalId: string | null = null,
      backoff = 0,
    ) => {
      const changed = await query(
        "UPDATE notification_outbox SET status=$1,failure_category=$2,external_id=$3,next_attempt_at=clock_timestamp()+($4*interval '1 second'),updated_at=clock_timestamp() WHERE id=$5 AND lease_token=$6 AND status='processing' AND lease_until>clock_timestamp() RETURNING id",
        [status, category, externalId, backoff, row.id, row.lease_token],
      );
      if (changed.rows.length) return true;
      // An expired/recovered/superseded worker has lost authority to confirm or retry.
      // Preserve unknown even if its old provider promise later reports success/no-send.
      await query(
        "UPDATE notification_outbox SET status='unknown',failure_category='expired_lease_unknown_outcome',updated_at=clock_timestamp() WHERE id=$1 AND lease_token=$2 AND status='processing' AND lease_until<=clock_timestamp()",
        [row.id, row.lease_token],
      );
      return false;
    };
    const order = row.order_id
      ? (
          await withinRuntimeScope({ order: row.order_id }, () =>
            query("SELECT id,total,customer FROM orders WHERE id=$1", [row.order_id]),
          )
        ).rows[0]
      : null;
    const recipient =
      row.channel === "sms" ? order?.customer.phone : order?.customer.email;
    if (!recipient) {
      if (await finish("failed", "recipient_missing")) result.failed++;
      else result.unknown++;
      continue;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const output = await Promise.race([
        options.adapter!.send({
          event: row.kind,
          locale: row.locale,
          recipient,
          message: renderNotification(row.kind, row.locale, order),
          idempotencyKey: row.id,
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("unknown_timeout")),
            timeoutMs,
          );
        }),
      ]);
      if (
        output.confirmed === true &&
        typeof output.providerId === "string" &&
        output.providerId.trim() &&
        output.providerId.length <= 200
      ) {
        if (await finish("confirmed", null, output.providerId))
          result.confirmed++;
        else result.unknown++;
      } else {
        await finish("unknown", "provider_confirmation_missing");
        result.unknown++;
      }
    } catch (error) {
      if (error instanceof ConfirmedNotSent) {
        const retry = error.retryable && row.attempts < 5;
        const recorded = await finish(
          retry ? "retry" : "failed",
          retry ? "confirmed_not_sent" : "attempts_exhausted",
          null,
          Math.min(3600, 60 * 2 ** (row.attempts - 1)),
        );
        if (!recorded) result.unknown++;
        else if (retry) result.retry++;
        else result.failed++;
      } else {
        await finish("unknown", "provider_outcome_unknown");
        result.unknown++;
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return result;
}
