import { z } from "./zod-config";
import type { DB } from "./db";
import { deliveryQuote, assertProductDelivery } from "./shipping-rules";
export const preDispatch = ["awaiting", "confirmed", "packing", "ready"];
export class OrderReviewConflictError extends Error {
  constructor() {
    super("Order review changed. Reload the order before trying again.");
  }
}
export class OrderReviewError extends Error {}
export const reviewActionSchema = z
  .object({
    action: z.enum(["approve", "hold", "resume", "reject"]),
    expectedRevision: z.number().int().nonnegative().max(2147483646),
    reason: z.string().trim().min(8).max(500).optional(),
    checks: z
      .object({
        contactVerified: z.literal(true),
        productsReady: z.literal(true),
      })
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.action === "approve" && !value.checks)
      ctx.addIssue({
        code: "custom",
        path: ["checks"],
        message: "Verify customer and product readiness",
      });
    if (["hold", "reject"].includes(value.action) && !value.reason)
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "A private reason is required",
      });
  });
export function assertReviewRevision(order: any, expected: number) {
  if (order.review_revision !== expected) throw new OrderReviewConflictError();
}
// Lock products in checkout's stable order. Stock already reserved by this order
// must remain sellable; a retry of an already dispatched parcel never deducts twice.
export async function assertOrderAvailability(db: DB, order: any) {
  const quantities = new Map<string, number>();
  for (const item of order.items)
    quantities.set(
      item.id,
      (quantities.get(item.id) ?? 0) + item.weight * item.quantity,
    );
  if (!quantities.size)
    throw new OrderReviewError("Order has no verifiable products");
  const delivery = [];
  for (const [id, grams] of [...quantities].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )) {
    const p = (
      await db.query("SELECT * FROM products WHERE id=$1 FOR UPDATE", [id])
    ).rows[0];
    if (
      !p ||
      p.status !== "active" ||
      (preDispatch.includes(order.status) &&
        (p.reserved < grams || p.stock < p.reserved))
    )
      throw new OrderReviewError(
        "Ordered product is unavailable or its reservation is not intact",
      );
    delivery.push({ id, grams, delivery_rules: p.delivery_rules });
  }
  assertProductDelivery(delivery, order.method, order.customer.district);
  const shipping = (
    await db.query("SELECT value FROM settings WHERE key='shipping' FOR SHARE")
  ).rows[0]?.value;
  if (!shipping)
    throw new OrderReviewError("Delivery settings are unavailable");
  if (order.method === "hub" && !shipping.hubs?.includes(order.customer.hub))
    throw new OrderReviewError(
      "The selected pickup hub is no longer available",
    );
  deliveryQuote(
    shipping,
    order.method,
    [...quantities.values()].reduce((sum, n) => sum + n, 0),
    order.customer.district,
  );
}
export function dispatchEligible(order: any) {
  return (
    order.review_status === "approved" &&
    ["ready", "failed"].includes(order.status)
  );
}
