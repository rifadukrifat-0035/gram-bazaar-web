import { assertCourierCompatibility } from "./courier-safety";
import {
  dispatchEligible,
  preDispatch,
  OrderReviewError,
  assertOrderAvailability,
} from "./order-review";
import { enqueueBusinessEvent } from "./outbox";
import { recordManualCourierBooking } from "./courier-safety";
import { z } from "@/lib/zod-config";
import { randomUUID } from "node:crypto";
import type { DB } from "./db";
export class ShipmentConflictError extends Error {
  constructor() {
    super(
      "Shipment snapshot is missing or changed. Reload the order before saving.",
    );
  }
}
export const shipmentSchema = z.object({
  courier: z.string().trim().min(1).max(100),
  reference: z.string().trim().max(150),
  cost: z.number().int().min(0).max(100000000),
  provider: z.enum(["manual", "steadfast", "pathao"]).optional(),
  status: z
    .enum(["recorded", "dispatched", "delivered", "failed", "returned"])
    .optional(),
  dispatched_at: z.union([z.iso.datetime(), z.literal("")]).optional(),
  notes: z.string().max(500).optional(),
  costRecorded: z.boolean().optional(),
});
export function publicShipment(value: any) {
  const text = (key: string, max: number) =>
    typeof value?.[key] === "string" ? value[key].slice(0, max) : "";
  const status = text("status", 30);
  const at = text("dispatched_at", 40);
  return {
    courier: text("courier", 100),
    reference: text("reference", 150),
    status: [
      "recorded",
      "dispatched",
      "delivered",
      "failed",
      "returned",
    ].includes(status)
      ? status
      : "recorded",
    dispatched_at: at && Number.isFinite(Date.parse(at)) ? at : "",
    source: "manual",
  };
}
export async function recordShipment(
  db: DB,
  order: any,
  input: z.infer<typeof shipmentSchema>,
  actor: string,
) {
  if (
    (preDispatch.includes(order.status) || order.status === "failed") &&
    (input.reference ||
      input.dispatched_at ||
      (input.status && input.status !== "recorded")) &&
    !dispatchEligible(order)
  )
    throw new OrderReviewError(
      "Admin approval and packing readiness are required before recording a booking",
    );
  if (preDispatch.includes(order.status) && input.reference)
    await assertOrderAvailability(db, order);
  const provider = input.provider ?? order.shipment.provider ?? "manual";
  for (const item of order.items)
    if (
      item.delivery_rules?.couriers &&
      !item.delivery_rules.couriers.includes(provider)
    )
      throw new Error("Courier is incompatible with an ordered product");
  if (input.status) {
    const allowed: Record<string, string[]> = {
      recorded: Object.keys({
        awaiting: 1,
        confirmed: 1,
        packing: 1,
        ready: 1,
        shipped: 1,
        delivered: 1,
        failed: 1,
        returned: 1,
        refunded: 1,
        cancelled: 1,
      }),
      dispatched: ["shipped", "failed", "delivered", "returned", "refunded"],
      delivered: ["delivered", "returned", "refunded"],
      failed: ["failed"],
      returned: ["returned", "refunded"],
    };
    if (!allowed[input.status].includes(order.status))
      throw new Error(
        "Record the matching order transition before the shipment status",
      );
  }
  const value = { ...order.shipment, ...input, provider, source: "manual" };
  if (
    input.dispatched_at &&
    Date.parse(input.dispatched_at) > Date.now() + 60000
  )
    throw new Error("Dispatch time cannot be in the future");
  if (JSON.stringify(order.shipment) === JSON.stringify(value)) return;
  if (value.reference) await assertCourierCompatibility(db, order, provider);
  await db.query("UPDATE orders SET shipment=$1 WHERE id=$2", [
    JSON.stringify(value),
    order.id,
  ]);
  await recordManualCourierBooking(db, order, value, actor);
  const eventId = randomUUID();
  await db.query(
    "INSERT INTO shipment_events(id,order_id,actor,detail) VALUES($1,$2,$3,$4)",
    [eventId, order.id, actor, JSON.stringify(value)],
  );
  await enqueueBusinessEvent(db, {
    key: `shipment:${eventId}`,
    kind: "shipment_updated",
    orderId: order.id,
    locale: order.locale ?? "bn",
  });
}
