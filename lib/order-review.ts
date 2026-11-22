import { z } from "./zod-config";
import type { DB } from "./db";
import { deliveryQuote, assertProductDelivery, shipmentGrams } from "./shipping-rules";
import { requiresMerchantFulfillmentEvidence } from "./merchant-fulfillment";
import { supportsCurrentWeightPricing } from "./product-package";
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
  const requireEvidence = requiresMerchantFulfillmentEvidence();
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
      !supportsCurrentWeightPricing(p.package_unit) ||
      (preDispatch.includes(order.status) &&
        (p.reserved < grams || p.stock < p.reserved))
    )
      throw new OrderReviewError(
        "Ordered product is unavailable or its reservation is not intact",
      );
    const gross = order.items
      .filter((item: { id: string }) => item.id === id)
      .reduce((sum: number, item: { weight: number; quantity: number }) => {
        if (!p.weights.includes(item.weight))
          throw new OrderReviewError("Ordered product is unavailable or its reservation is not intact");
        return sum + shipmentGrams(p, item.weight, item.quantity, requireEvidence);
      }, 0);
    delivery.push({ id, grams: gross, delivery_rules: p.delivery_rules });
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
  const grossGrams = delivery.reduce((sum, line) => sum + line.grams, 0);
  deliveryQuote(
    shipping,
    order.method,
    grossGrams,
    order.customer.district,
    requireEvidence,
  );
  return grossGrams;
}
export function dispatchEligible(order: any) {
  return (
    order.review_status === "approved" &&
    ["ready", "failed"].includes(order.status)
  );
}
