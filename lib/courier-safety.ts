import { randomUUID } from "node:crypto";
import type { DB } from "./db";
import { audit } from "./audit";
export class CourierBookingConflictError extends Error {
  constructor(
    message = "Courier booking conflict. Reload order to view latest booking status.",
  ) {
    super(message);
    this.name = "CourierBookingConflictError";
  }
}
export class CourierDispatchError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "CourierDispatchError";
  }
}
export class CourierVisibilityError extends Error {
  constructor() {
    super(
      "Courier safety is unavailable; private database access requires review.",
    );
  }
}
export const ACTIVE_BOOKING_STATES = [
  "booking_requested",
  "processing",
  "confirmed",
  "outcome_unknown",
  "reconciliation_required",
  "manually_recorded",
  "cancel_requested",
  "cancel_failed",
  "cancel_unknown",
];
export const UNRESOLVED_BOOKING_STATES = [
  "booking_requested",
  "processing",
  "outcome_unknown",
  "reconciliation_required",
  "cancel_requested",
  "cancel_failed",
  "cancel_unknown",
];
export async function assertCourierVisibility(db: DB) {
  const r = (
    await db.query(
      "SELECT row_security_active('public.courier_bookings'::regclass) OR row_security_active('public.courier_booking_commands'::regclass) AS filtered",
    )
  ).rows[0];
  if (r?.filtered !== false) throw new CourierVisibilityError();
}
export async function activeCourierBooking(db: DB, id: string) {
  await assertCourierVisibility(db);
  return (
    (
      await db.query(
        "SELECT * FROM courier_bookings WHERE order_id=$1 AND booking_state=ANY($2::text[]) FOR UPDATE",
        [id, ACTIVE_BOOKING_STATES],
      )
    ).rows[0] ?? null
  );
}
export function manualProvider(value: unknown) {
  return ["manual", "steadfast", "pathao"].includes(String(value))
    ? String(value)
    : "manual";
}
export async function cancelledReference(db: DB, order: any) {
  if (!order.shipment?.reference) return false;
  return !!(
    await db.query(
      "SELECT id FROM courier_bookings WHERE order_id=$1 AND booking_state='cancel_confirmed' AND courier_reference=$2 AND provider=$3",
      [
        order.id,
        order.shipment.reference,
        manualProvider(order.shipment.provider),
      ],
    )
  ).rows[0];
}
export async function assertCourierReviewMutable(db: DB, order: any) {
  if (
    (await activeCourierBooking(db, order.id)) ||
    (order.shipment?.reference && !(await cancelledReference(db, order)))
  )
    throw new CourierDispatchError(
      "Reconcile or verify external cancellation of the courier booking before Hold or Reject",
      "BOOKING_UNRESOLVED",
    );
}
export async function assertCourierCompatibility(
  db: DB,
  order: any,
  provider: string,
) {
  for (const item of order.items)
    if (
      item.delivery_rules?.couriers &&
      !item.delivery_rules.couriers.includes(provider)
    )
      throw new CourierDispatchError(
        "Courier is incompatible with an ordered product",
        "INCOMPATIBLE_COURIER",
      );
  for (const id of [
    ...new Set<string>(order.items.map((i: any) => i.id)),
  ].sort()) {
    const p = (
      await db.query(
        "SELECT delivery_rules FROM products WHERE id=$1 FOR SHARE",
        [id],
      )
    ).rows[0];
    if (
      p?.delivery_rules?.couriers &&
      !p.delivery_rules.couriers.includes(provider)
    )
      throw new CourierDispatchError(
        "Courier is incompatible with current product delivery rules",
        "INCOMPATIBLE_COURIER",
      );
  }
}
export async function assertCourierDispatchClear(db: DB, order: any) {
  const b = await activeCourierBooking(db, order.id);
  if (b && UNRESOLVED_BOOKING_STATES.includes(b.booking_state))
    throw new CourierDispatchError(
      "Courier booking outcome is unresolved; dispatch is blocked",
      "BOOKING_UNRESOLVED",
    );
  if (!b && (await cancelledReference(db, order)))
    throw new CourierDispatchError(
      "The current tracking reference was cancelled. Clear it or verify a new booking before dispatch.",
      "CANCELLED_REFERENCE",
    );
  if (b) await assertCourierCompatibility(db, order, b.provider);
  else if (order.shipment?.reference)
    await assertCourierCompatibility(
      db,
      order,
      manualProvider(order.shipment.provider),
    );
}
export async function courierEvent(
  db: DB,
  b: any,
  state: string,
  actor: string,
  action: string,
  detail: Record<string, unknown> = {},
) {
  const event = {
    action,
    state,
    actor,
    at: new Date().toISOString(),
    ...detail,
  };
  await db.query(
    "UPDATE courier_bookings SET booking_state=$1,revision=revision+1,history=$2,updated_at=now() WHERE id=$3",
    [state, JSON.stringify([...(b.history ?? []), event]), b.id],
  );
  await audit(db, actor, "courier." + action, {
    orderId: b.order_id,
    bookingId: b.id,
    ...event,
  });
  return (await db.query("SELECT * FROM courier_bookings WHERE id=$1", [b.id]))
    .rows[0];
}
export async function recordManualCourierBooking(
  db: DB,
  order: any,
  input: any,
  actor: string,
) {
  const b = await activeCourierBooking(db, order.id);
  if (!input.reference) {
    if (b && ["confirmed", "manually_recorded"].includes(b.booking_state))
      throw new CourierDispatchError(
        "Verify external cancellation before clearing the recorded reference",
        "BOOKING_UNRESOLVED",
      );
    return;
  }
  if (b) {
    if (UNRESOLVED_BOOKING_STATES.includes(b.booking_state))
      throw new CourierBookingConflictError(
        "Use explicit verified booking reconciliation before changing the reference",
      );
    if (
      b.courier_reference !== input.reference ||
      b.provider !== input.provider
    ) {
      await db.query(
        "UPDATE courier_bookings SET provider=$1,courier_reference=$2,tracking_code=$2 WHERE id=$3",
        [manualProvider(input.provider), input.reference, b.id],
      );
      await courierEvent(
        db,
        b,
        "manually_recorded",
        actor,
        "manual_reference_corrected",
        {
          reference: input.reference,
          provider: manualProvider(input.provider),
        },
      );
    }
    return;
  }
  if (await cancelledReference(db, { ...order, shipment: input })) return;
  const id = "CB-MANUAL-" + randomUUID();
  await db.query(
    "INSERT INTO courier_bookings(id,order_id,provider,booking_state,idempotency_key,courier_reference,tracking_code,actor,mode) VALUES($1,$2,$3,'manually_recorded',$4,$5,$5,$6,'manual')",
    [
      id,
      order.id,
      manualProvider(input.provider),
      `manual:${id}`,
      input.reference,
      actor,
    ],
  );
  await courierEvent(
    db,
    { id, order_id: order.id, history: [] },
    "manually_recorded",
    actor,
    "manual_reference_recorded",
    { reference: input.reference },
  );
}
