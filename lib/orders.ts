import { setRuntimeScope } from "./runtime-scope";
import {
  assertCourierDispatchClear,
  assertCourierReviewMutable,
} from "./courier-safety";
import {
  reviewActionSchema,
  preDispatch,
  assertReviewRevision,
  assertOrderAvailability,
  OrderReviewError,
} from "./order-review";
import { assertProductDelivery, shipmentGrams } from "./shipping-rules";
import { requiresMerchantFulfillmentEvidence } from "./merchant-fulfillment";
import { quantityAllowed } from "./purchase-rules";
import { supportsCurrentWeightPricing } from "./product-package";
import { randomUUID } from "node:crypto";
import { scopedTransaction, DB } from "./db";
import {
  checkoutSchema,
  lineTotal,
  shippingFee,
  canTransition,
} from "./domain";
import { hash } from "./auth";
import { audit } from "./audit";
export { audit } from "./audit";
import { enqueueBusinessEvent, lowStockEvent } from "./outbox";
export async function createOrder(
  input: unknown,
  userId: string | null = null,
) {
  const v = checkoutSchema.parse(input);
  const fingerprint = hash(JSON.stringify(v));
  return scopedTransaction({
    operation: "checkout", account: userId, requestKey: v.key,
    requestHash: fingerprint, products: v.items.map(({ id }) => id),
  }, async (db) => {
    // Serialize only retries of this submission. Hash collisions merely wait;
    // product/account row locks still protect stock and the post-checkout cart fence.
    await db.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1::text,42175))",
      [v.key],
    );
    const prior = (
      await db.query(
        "SELECT id,request_hash,total,user_id FROM orders WHERE request_key=$1",
        [v.key],
      )
    ).rows[0];
    if (prior) {
      if (prior.request_hash !== fingerprint || prior.user_id !== userId)
        throw new Error("Submission key already used");
      return { id: prior.id, total: prior.total };
    }
    const collisionView = (await db.query(
      "SELECT pg_catalog.to_regclass('gram_runtime_private.checkout_key_collision') IS NOT NULL AS installed",
    )).rows[0]?.installed;
    if (collisionView) {
      const { rows: [collision] } = await db.query(
        "SELECT occupied FROM gram_runtime_private.checkout_key_collision",
      );
      if (collision?.occupied === true) throw new Error("Submission key already used");
      if (collision?.occupied !== false) throw new Error("Checkout replay is unavailable");
    }
    if (userId)
      await db.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [userId]);
    const requireEvidence = requiresMerchantFulfillmentEvidence();
    const settings = (
      await db.query(
        "SELECT value FROM settings WHERE key='shipping' FOR SHARE",
      )
    ).rows[0]?.value;
    if (!settings) throw new Error("Delivery method unavailable");
    if (v.method === "hub" && !settings.hubs.includes(v.customer.hub))
      throw new Error("Unsupported pickup hub");
    const needed = new Map<string, number>();
    for (const i of v.items)
      needed.set(i.id, (needed.get(i.id) || 0) + i.weight * i.quantity);
    const products = new Map<string, any>();
    for (const id of [...needed.keys()].sort()) {
      const p = (
        await db.query("SELECT * FROM products WHERE id=$1 FOR UPDATE", [id])
      ).rows[0];
      if (
        !p ||
        p.status !== "active" ||
        !supportsCurrentWeightPricing(p.package_unit) ||
        p.stock - p.reserved < needed.get(id)!
      )
        throw new Error("Insufficient stock or product unavailable");
      products.set(id, p);
    }
    const packageCounts = new Map<string, { id: string; quantity: number }>();
    for (const i of v.items) {
      const key = i.id + ":" + i.weight;
      const old = packageCounts.get(key);
      packageCounts.set(key, {
        id: i.id,
        quantity: (old?.quantity ?? 0) + i.quantity,
      });
    }
    for (const value of packageCounts.values())
      if (!quantityAllowed(products.get(value.id), value.quantity))
        throw new Error(
          "Quantity does not match the product minimum, maximum or step",
        );
    let subtotal = 0,
      cost = 0,
      grams = 0;
    const deliveryWeights = new Map<string, number>();
    const items = v.items.map((i) => {
      const p = products.get(i.id);
      if (!p.weights.includes(i.weight)) throw new Error("Invalid weight");
      const total = lineTotal(p.price, i.weight, i.quantity);
      subtotal += total;
      cost += lineTotal(p.cost, i.weight, i.quantity);
      const gross = shipmentGrams(p, i.weight, i.quantity, requireEvidence);
      grams += gross;
      deliveryWeights.set(i.id, (deliveryWeights.get(i.id) ?? 0) + gross);
      return {
        ...i,
        en: p.en,
        bn: p.bn,
        price: p.price,
        total,
        delivery_rules: p.delivery_rules ?? {},
      };
    });
    assertProductDelivery(
      [...deliveryWeights].map(([id, grams]) => ({
        id,
        grams,
        delivery_rules: products.get(id).delivery_rules,
      })),
      v.method,
      v.customer.district,
    );
    const shipping = shippingFee(
        settings,
        v.method,
        grams,
        v.customer.district,
        requireEvidence,
      ),
      id = "GB-" + randomUUID().slice(0, 8).toUpperCase();
    setRuntimeScope({ order: id });
    if (
      ![subtotal, cost, subtotal + shipping].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= 2000000000,
      )
    )
      throw new Error("Order exceeds supported money limits");
    if (
      v.expectedTotal !== undefined &&
      v.expectedTotal !== subtotal + shipping
    )
      throw new Error("Price changed; refresh the order summary");
    await db.query(
      "INSERT INTO orders(id,token_hash,request_key,request_hash,user_id,customer,items,subtotal,shipping,total,cost,method,history,locale,cost_items) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)",
      [
        id,
        hash(v.token),
        v.key,
        fingerprint,
        userId,
        JSON.stringify(v.customer),
        JSON.stringify(items),
        subtotal,
        shipping,
        subtotal + shipping,
        cost,
        v.method,
        JSON.stringify([{ status: "awaiting", at: new Date().toISOString() }]),
        v.locale ?? "bn",
        JSON.stringify(
          v.items.map((i) => {
            const p = products.get(i.id);
            return {
              id: p.id,
              en: p.en,
              category: p.category,
              grams: i.weight * i.quantity,
              revenue: lineTotal(p.price, i.weight, i.quantity),
              cost: lineTotal(p.cost, i.weight, i.quantity),
            };
          }),
        ),
      ],
    );
    await enqueueBusinessEvent(db, {
      key: `order:${id}:received`,
      kind: "received",
      orderId: id,
      locale: v.locale ?? "bn",
      customerNotification: true,
    });
    for (const [pid, n] of needed) {
      await db.query("UPDATE products SET reserved=reserved+$1 WHERE id=$2", [
        n,
        pid,
      ]);
      const product = products.get(pid);
      await lowStockEvent(db, {
        key: `reservation:${id}:${pid}`,
        productId: pid,
        before: product.stock - product.reserved,
        after: product.stock - product.reserved - n,
        threshold: product.threshold,
      });
      await db.query(
        "INSERT INTO inventory(id,product_id,order_id,delta,kind) VALUES($1,$2,$3,$4,$5)",
        [randomUUID(), pid, id, -n, "reservation"],
      );
    }
    if (v.analyticsSession)
      await db.query(
        "INSERT INTO events(id,session,kind,path,source) VALUES($1,$2,$3,$4,$5)",
        [
          randomUUID(),
          v.analyticsSession,
          "completed",
          "/checkout",
          "checkout",
        ],
      );
    if (userId) {
      const saved = (
        await db.query("SELECT items FROM carts WHERE user_id=$1 FOR UPDATE", [
          userId,
        ])
      ).rows[0];
      if (saved) {
        const purchased = new Map(
          v.items.map((i) => [i.id + ":" + i.weight, 0]),
        );
        for (const i of v.items)
          purchased.set(
            i.id + ":" + i.weight,
            (purchased.get(i.id + ":" + i.weight) ?? 0) + i.quantity,
          );
        const remaining = saved.items
          .map((i: any) => ({
            ...i,
            quantity: Math.max(
              0,
              i.quantity - (purchased.get(i.id + ":" + i.weight) ?? 0),
            ),
          }))
          .filter((i: any) => i.quantity > 0);
        await db.query(
          "UPDATE carts SET items=$1,revision=revision+1,updated_at=now() WHERE user_id=$2",
          [JSON.stringify(remaining), userId],
        );
      } else {
        // Even an empty/unsaved cart advances: a delayed pre-checkout write must not resurrect it.
        await db.query(
          "INSERT INTO carts(user_id,items,revision) VALUES($1,'[]',1)",
          [userId],
        );
      }
    }
    await audit(db, userId || "guest", "order.created", { id });
    return { id, total: subtotal + shipping };
  });
}
async function lockOrderActor(db: DB, actor: string) {
  const u = (
    await db.query("SELECT role FROM users WHERE id=$1 FOR SHARE", [actor])
  ).rows[0];
  if (!u || !["owner", "admin", "orders"].includes(u.role))
    throw new Error("Forbidden");
  setRuntimeScope({ role: u.role });
}
async function lockedOrder(db: DB, id: string) {
  const o = (
    await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [id])
  ).rows[0];
  if (!o) throw new Error("Order not found");
  return o;
}
async function applyOrderStatus(db: DB, o: any, status: string, actor: string) {
  const id = o.id;
  if (!canTransition(o.status, status))
    throw new Error("Invalid order transition");
  if (o.review_status === "hold" && status !== "cancelled")
    throw new OrderReviewError(
      "Resume and approve the order before fulfillment",
    );
  if (["packing", "ready", "shipped"].includes(status)) {
    if (o.review_status !== "approved")
      throw new OrderReviewError(
        "Admin verification is required before fulfillment",
      );
    await assertOrderAvailability(db, o);
  }
  if (status === "shipped") await assertCourierDispatchClear(db, o);
  if (status === "cancelled") await assertCourierReviewMutable(db, o);
  if (
    status === "cancelled" ||
    (status === "shipped" && o.status !== "failed")
  ) {
    const quantities = new Map<string, number>();
    for (const i of o.items)
      quantities.set(i.id, (quantities.get(i.id) ?? 0) + i.weight * i.quantity);
    for (const [productId, n] of [...quantities].sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    )) {
      await db.query("SELECT id FROM products WHERE id=$1 FOR UPDATE", [
        productId,
      ]);
      await db.query(
        status === "cancelled"
          ? "UPDATE products SET reserved=reserved-$1 WHERE id=$2"
          : "UPDATE products SET reserved=reserved-$1,stock=stock-$1 WHERE id=$2",
        [n, productId],
      );
      await db.query(
        "INSERT INTO inventory(id,product_id,order_id,delta,kind,actor) VALUES($1,$2,$3,$4,$5,$6)",
        [
          randomUUID(),
          productId,
          id,
          status === "cancelled" ? n : -n,
          status === "cancelled" ? "release" : "dispatch",
          actor,
        ],
      );
    }
  }
  const history = [...o.history, { status, at: new Date().toISOString() }];
  await db.query("UPDATE orders SET status=$1,history=$2 WHERE id=$3", [
    status,
    JSON.stringify(history),
    id,
  ]);
  const kinds = {
    confirmed: "confirmed",
    cancelled: "cancelled",
    ready: "packing_completed",
    shipped: "dispatched",
    delivered: "delivered",
    failed: "delivery_failed",
    returned: "return_recorded",
  } as const;
  const kind = kinds[status as keyof typeof kinds];
  if (kind)
    await enqueueBusinessEvent(db, {
      key: `order:${id}:status:${history.length}:${status}`,
      kind,
      orderId: id,
      locale: o.locale ?? "bn",
      customerNotification: true,
    });
  await audit(db, actor, "order.status", { id, status });
}
export async function updateOrder(
  id: string,
  status: string,
  actor: string,
  expectedRevision?: number,
) {
  if (status === "confirmed")
    throw new OrderReviewError("Use the explicit order approval action");
  return scopedTransaction({ operation: "order-work", account: actor, order: id }, async (db) => {
    await lockOrderActor(db, actor);
    const o = await lockedOrder(db, id);
    if (expectedRevision !== undefined)
      assertReviewRevision(o, expectedRevision);
    await applyOrderStatus(db, o, status, actor);
    await db.query(
      "UPDATE orders SET review_revision=review_revision+1,review_status=CASE WHEN $1='cancelled' THEN 'rejected' ELSE review_status END WHERE id=$2",
      [status, id],
    );
    return { ok: true };
  });
}
export async function reviewOrder(id: string, input: unknown, actor: string) {
  const v = reviewActionSchema.parse(input);
  return scopedTransaction({ operation: "order-work", account: actor, order: id }, async (db) => {
    await lockOrderActor(db, actor);
    const o = await lockedOrder(db, id);
    assertReviewRevision(o, v.expectedRevision);
    const legacyRetry = o.status === "failed" && o.review_status === "legacy";
    if (
      !preDispatch.includes(o.status) &&
      !(v.action === "approve" && legacyRetry)
    )
      throw new OrderReviewError(
        "Order is no longer open for pre-dispatch review",
      );
    let next: string;
    if (v.action === "approve") {
      if (o.review_status !== "pending" && !legacyRetry)
        throw new OrderReviewError(
          "Only a pending verification can be approved",
        );
      await assertOrderAvailability(db, o);
      next = "approved";
      if (o.status === "awaiting")
        await applyOrderStatus(
          db,
          { ...o, review_status: next },
          "confirmed",
          actor,
        );
    } else if (v.action === "hold") {
      await assertCourierReviewMutable(db, o);
      if (!["pending", "approved"].includes(o.review_status))
        throw new OrderReviewError(
          "Only pending or approved orders can be held",
        );
      next = "hold";
    } else if (v.action === "resume") {
      if (o.review_status !== "hold")
        throw new OrderReviewError("Only held orders can resume verification");
      next = "pending";
    } else {
      if (!["pending", "approved", "hold"].includes(o.review_status))
        throw new OrderReviewError("Order cannot be rejected");
      await applyOrderStatus(db, o, "cancelled", actor);
      next = "rejected";
    }
    const revision = o.review_revision + 1;
    const event = {
      action: v.action,
      status: next,
      revision,
      actor,
      at: new Date().toISOString(),
      ...(v.reason ? { reason: v.reason } : {}),
      ...(v.checks ? { checks: v.checks } : {}),
    };
    await db.query(
      "UPDATE orders SET review_status=$1,review_revision=$2,review_history=$3 WHERE id=$4",
      [next, revision, JSON.stringify([...o.review_history, event]), id],
    );
    await audit(db, actor, "order.review", { id, ...event });
    return { ok: true, review_status: next, review_revision: revision };
  });
}
