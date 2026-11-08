import { randomUUID } from "node:crypto";
import { z } from "./zod-config";
import type { DB } from "./db";
import { transaction } from "./db";
import {
  preDispatch,
  dispatchEligible,
  assertOrderAvailability,
  assertReviewRevision,
  OrderReviewError,
  OrderReviewConflictError,
} from "./order-review";
import {
  CourierBookingState,
  CourierId,
  CourierBookingRequest,
  CourierProviderError,
  ICourierAdapter,
  SteadfastCourierAdapter,
  MockCourierAdapter,
  redactCourierPayload,
} from "./courier-adapter";
import { enqueueBusinessEvent } from "./outbox";
import { audit } from "./audit";

export class CourierBookingConflictError extends Error {
  constructor(message = "Courier booking conflict. Reload order to view latest booking status.") {
    super(message);
    this.name = "CourierBookingConflictError";
  }
}

export class CourierDispatchError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = "CourierDispatchError";
  }
}

export const ACTIVE_BOOKING_STATES: CourierBookingState[] = [
  "booking_requested",
  "processing",
  "confirmed",
  "outcome_unknown",
  "reconciliation_required",
];

export const bookCourierPayloadSchema = z.object({
  provider: z.enum(["steadfast", "pathao", "manual"]),
  expectedRevision: z.number().int().nonnegative().max(2147483646),
  idempotencyKey: z.string().uuid().optional(),
  note: z.string().trim().max(500).optional(),
});

export const bookCourierSchema = bookCourierPayloadSchema.extend({
  orderId: z.string().min(1).max(80),
});

export const dispatchReconcileActionSchema = z
  .object({
    action: z.enum(["confirm", "mark_failed", "check_provider"]),
    reference: z.string().trim().max(150).optional(),
    reason: z.string().trim().min(8).max(500).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.action === "confirm" && !val.reference) {
      ctx.addIssue({
        code: "custom",
        path: ["reference"],
        message: "A courier tracking reference or consignment ID is required to confirm",
      });
    }
    if (val.action === "mark_failed" && !val.reason) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "A private reason is required to mark the ambiguous booking as failed",
      });
    }
  });

export const reconcileCourierSchema = z.object({
  orderId: z.string().min(1).max(80),
  expectedRevision: z.number().int().nonnegative().max(2147483646),
  action: z.enum(["confirm", "mark_failed", "check_provider"]),
  reference: z.string().trim().max(150).optional(),
  reason: z.string().trim().min(8).max(500).optional(),
}).superRefine((val, ctx) => {
  if (val.action === "confirm" && !val.reference) {
    ctx.addIssue({
      code: "custom",
      path: ["reference"],
      message: "A courier tracking reference or consignment ID is required to confirm",
    });
  }
  if (val.action === "mark_failed" && !val.reason) {
    ctx.addIssue({
      code: "custom",
      path: ["reason"],
      message: "A private reason is required to mark the ambiguous booking as failed",
    });
  }
});

/** Share-lock and verify staff role */
export async function lockDispatchActor(db: DB, actorId: string): Promise<string> {
  const user = (
    await db.query("SELECT role FROM users WHERE id=$1 FOR SHARE", [actorId])
  ).rows[0];
  if (!user || !["owner", "admin", "orders"].includes(user.role)) {
    throw new Error("Forbidden");
  }
  return user.role;
}

/** Lock order for write and return order row */
export async function lockDispatchOrder(db: DB, orderId: string) {
  const order = (
    await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [orderId])
  ).rows[0];
  if (!order) throw new Error("Order not found");
  return order;
}

/** Fetch latest courier booking record for an order */
export async function getLatestBooking(db: DB, orderId: string) {
  return (
    await db.query(
      "SELECT * FROM courier_bookings WHERE order_id=$1 ORDER BY created_at DESC, id DESC LIMIT 1",
      [orderId],
    )
  ).rows[0] || null;
}

/** Assert complete dispatch eligibility at server/database boundary */
export async function assertDispatchEligibility(db: DB, order: any, latestBooking?: any) {
  if (order.review_status !== "approved") {
    throw new OrderReviewError("Admin verification is required before courier dispatch booking");
  }

  if (!["ready", "failed"].includes(order.status)) {
    throw new OrderReviewError("Order must be in ready or failed fulfillment status for courier booking");
  }

  if (latestBooking) {
    if (ACTIVE_BOOKING_STATES.includes(latestBooking.booking_state)) {
      if (["outcome_unknown", "reconciliation_required"].includes(latestBooking.booking_state)) {
        throw new CourierBookingConflictError(
          "Courier booking outcome is ambiguous; reconciliation is required before dispatching",
        );
      }
      if (order.status !== "failed" || ["booking_requested", "processing"].includes(latestBooking.booking_state)) {
        throw new CourierBookingConflictError("An active courier booking already exists for this order");
      }
    }
  }

  // Pre-dispatch product availability & intact reservation check
  await assertOrderAvailability(db, order);
}

/** Assert courier compatibility with all ordered products */
export function assertCourierProductCompatibility(order: any, provider: CourierId) {
  for (const item of order.items) {
    if (item.delivery_rules?.couriers && !item.delivery_rules.couriers.includes(provider)) {
      throw new CourierDispatchError(
        `Courier ${provider} is incompatible with ordered product ${item.en || item.id}`,
        "INCOMPATIBLE_COURIER",
      );
    }
  }
}

/** Select appropriate courier adapter instance */
export function resolveCourierAdapter(provider: CourierId, customAdapter?: ICourierAdapter): ICourierAdapter {
  if (customAdapter) return customAdapter;
  if (provider === "steadfast") {
    return new SteadfastCourierAdapter();
  }
  if (provider === "pathao") {
    // Pathao live integration is disabled by policy
    return new MockCourierAdapter({ mode: "disabled" });
  }
  return new MockCourierAdapter({ mode: "disabled" });
}

/**
 * Initiate durable courier booking
 * Phase 1: Atomic intent creation under transaction with idempotency and state locks.
 * Phase 2: Provider execution with timeout handling and ambiguous-outcome reconciliation.
 */
export async function initiateCourierBooking(
  input: z.infer<typeof bookCourierSchema>,
  actorId: string,
  options?: { customAdapter?: ICourierAdapter; timeoutMs?: number },
) {
  const v = bookCourierSchema.parse(input);
  const idempotencyKey = v.idempotencyKey || randomUUID();

  // Phase 1: Lock order, verify eligibility, check duplicates, create durable booking intent
  const intentResult = await transaction(async (db) => {
    await lockDispatchActor(db, actorId);
    const order = await lockDispatchOrder(db, v.orderId);
    assertReviewRevision(order, v.expectedRevision);

    const latest = await getLatestBooking(db, v.orderId);
    await assertDispatchEligibility(db, order, latest);
    assertCourierProductCompatibility(order, v.provider);

    // Compute total weight
    let weightGrams = 0;
    for (const item of order.items) {
      weightGrams += (item.weight || 0) * (item.quantity || 1);
    }

    const bookingId = "CB-" + randomUUID().slice(0, 8).toUpperCase();
    const recipientSnapshot = {
      name: order.customer.name,
      phone: order.customer.phone,
      address: order.customer.address,
      district: order.customer.district,
      division: order.customer.division,
      hub: order.customer.hub,
    };

    // Calculate COD amount in BDT: if payment is pending, collect total in BDT (poisha to BDT or integer taka)
    // Note: order.total is in integer taka or poisha depending on lineTotal.
    // In gram-bazaar, order.total is integer BDT (lineTotal = price * grams * qty / 1000).
    const codAmount = order.payment === "pending" ? Math.max(0, order.total) : 0;

    await db.query(
      `INSERT INTO courier_bookings (
        id, order_id, provider, booking_state, idempotency_key, cod_amount,
        recipient_snapshot, actor, created_at, updated_at
      ) VALUES ($1, $2, $3, 'booking_requested', $4, $5, $6, $7, now(), now())`,
      [
        bookingId,
        order.id,
        v.provider,
        idempotencyKey,
        codAmount,
        JSON.stringify(recipientSnapshot),
        actorId,
      ],
    );

    // Advance order review revision to serialize subsequent actions
    const nextRevision = order.review_revision + 1;
    await db.query(
      "UPDATE orders SET review_revision=$1 WHERE id=$2",
      [nextRevision, order.id],
    );

    await audit(db, actorId, "courier.booking_requested", {
      bookingId,
      orderId: order.id,
      provider: v.provider,
      idempotencyKey,
    });

    return {
      bookingId,
      order,
      weightGrams,
      codAmount,
      recipientSnapshot,
      nextRevision,
    };
  });

  const { bookingId, order, weightGrams, codAmount, nextRevision } = intentResult;

  // Phase 2: Execute provider call via adapter
  const adapter = resolveCourierAdapter(v.provider, options?.customAdapter);
  const bookingRequest: CourierBookingRequest = {
    orderId: order.id,
    invoice: order.id,
    recipient: {
      name: order.customer.name,
      phone: order.customer.phone,
      address: order.customer.address,
      district: order.customer.district,
      division: order.customer.division,
    },
    weightGrams,
    codAmount,
    deliveryType: order.method === "hub" ? "hub" : "home",
    note: v.note || order.customer.notes || undefined,
    idempotencyKey,
  };

  // Mark processing
  await transaction(async (db) => {
    await db.query(
      "UPDATE courier_bookings SET booking_state='processing', updated_at=now() WHERE id=$1",
      [bookingId],
    );
  });

  try {
    const result = await adapter.book(bookingRequest, options?.timeoutMs);

    // Success path: commit confirmed booking & update order shipment snapshot
    return await transaction(async (db) => {
      await db.query(
        `UPDATE courier_bookings SET
          booking_state='confirmed',
          consignment_id=$1,
          tracking_code=$2,
          courier_reference=$3,
          updated_at=now()
        WHERE id=$4`,
        [
          result.consignmentId || null,
          result.trackingCode || null,
          result.courierReference || result.trackingCode || null,
          bookingId,
        ],
      );

      const trackingRef = result.courierReference || result.trackingCode || String(result.consignmentId);
      const updatedShipment = {
        ...order.shipment,
        provider: v.provider,
        courier: v.provider === "steadfast" ? "Steadfast Courier" : v.provider,
        reference: trackingRef,
        status: "recorded",
        source: "automated",
        booking_state: "confirmed",
        booking_id: bookingId,
      };

      await db.query(
        "UPDATE orders SET shipment=$1 WHERE id=$2",
        [JSON.stringify(updatedShipment), order.id],
      );

      const eventId = randomUUID();
      await db.query(
        "INSERT INTO shipment_events(id, order_id, actor, detail) VALUES($1, $2, $3, $4)",
        [eventId, order.id, actorId, JSON.stringify(updatedShipment)],
      );

      await enqueueBusinessEvent(db, {
        key: `courier:${bookingId}:confirmed`,
        kind: "shipment_updated",
        orderId: order.id,
        locale: order.locale ?? "bn",
      });

      await audit(db, actorId, "courier.booking_confirmed", {
        bookingId,
        orderId: order.id,
        provider: v.provider,
        reference: trackingRef,
        consignmentId: result.consignmentId,
      });

      return {
        ok: true,
        bookingId,
        bookingState: "confirmed" as CourierBookingState,
        reference: trackingRef,
        reviewRevision: nextRevision,
      };
    });
  } catch (err: any) {
    const errorType = err instanceof CourierProviderError ? err.errorType : "UNKNOWN";
    const errorMessage = err.message || "Unknown courier error";

    // Classify error: Ambiguous outcome vs Known Rejection
    const isAmbiguous = [
      "NETWORK_TIMEOUT",
      "NETWORK_ERROR",
      "PROVIDER_ERROR",
      "UNKNOWN",
    ].includes(errorType);

    if (isAmbiguous) {
      // Mark OUTCOME_UNKNOWN and require reconciliation. DO NOT RETRY!
      await transaction(async (db) => {
        await db.query(
          `UPDATE courier_bookings SET
            booking_state='outcome_unknown',
            error_code=$1,
            error_message=$2,
            reconciliation_reason=$3,
            updated_at=now()
          WHERE id=$4`,
          [errorType, errorMessage, "Provider response lost or ambiguous; reconciliation required", bookingId],
        );

        const updatedShipment = {
          ...order.shipment,
          provider: v.provider,
          booking_state: "outcome_unknown",
          booking_id: bookingId,
        };
        await db.query(
          "UPDATE orders SET shipment=$1 WHERE id=$2",
          [JSON.stringify(updatedShipment), order.id],
        );

        await audit(db, actorId, "courier.booking_ambiguous", {
          bookingId,
          orderId: order.id,
          provider: v.provider,
          errorType,
          errorMessage,
        });
      });

      throw new CourierDispatchError(
        `Courier booking outcome unknown (${errorMessage}). Reconciliation is required before retrying.`,
        "OUTCOME_UNKNOWN",
      );
    } else {
      // Known rejection (e.g. 422 VALIDATION_ERROR or INTEGRATION_DISABLED)
      await transaction(async (db) => {
        await db.query(
          `UPDATE courier_bookings SET
            booking_state='known_rejected',
            error_code=$1,
            error_message=$2,
            updated_at=now()
          WHERE id=$3`,
          [errorType, errorMessage, bookingId],
        );

        await audit(db, actorId, "courier.booking_rejected", {
          bookingId,
          orderId: order.id,
          provider: v.provider,
          errorType,
          errorMessage,
        });
      });

      throw new CourierDispatchError(errorMessage, errorType);
    }
  }
}

/**
 * Reconcile an ambiguous booking outcome
 */
export async function reconcileCourierBooking(
  input: z.infer<typeof reconcileCourierSchema>,
  actorId: string,
  options?: { customAdapter?: ICourierAdapter },
) {
  const v = reconcileCourierSchema.parse(input);

  return transaction(async (db) => {
    await lockDispatchActor(db, actorId);
    const order = await lockDispatchOrder(db, v.orderId);
    assertReviewRevision(order, v.expectedRevision);

    const latest = await getLatestBooking(db, v.orderId);
    if (!latest) {
      throw new Error("No courier booking record found for this order");
    }

    if (!["outcome_unknown", "reconciliation_required", "processing"].includes(latest.booking_state)) {
      throw new Error(`Booking in state '${latest.booking_state}' does not require reconciliation`);
    }

    const nextRevision = order.review_revision + 1;

    if (v.action === "confirm") {
      const reference = v.reference!;
      await db.query(
        `UPDATE courier_bookings SET
          booking_state='confirmed',
          courier_reference=$1,
          tracking_code=$1,
          reconciliation_reason=$2,
          updated_at=now()
        WHERE id=$3`,
        [reference, v.reason || "Staff verified provider consignment", latest.id],
      );

      const updatedShipment = {
        ...order.shipment,
        provider: latest.provider,
        courier: latest.provider === "steadfast" ? "Steadfast Courier" : latest.provider,
        reference,
        status: "recorded",
        source: "automated",
        booking_state: "confirmed",
        booking_id: latest.id,
      };

      await db.query(
        "UPDATE orders SET shipment=$1, review_revision=$2 WHERE id=$3",
        [JSON.stringify(updatedShipment), nextRevision, order.id],
      );

      const eventId = randomUUID();
      await db.query(
        "INSERT INTO shipment_events(id, order_id, actor, detail) VALUES($1, $2, $3, $4)",
        [eventId, order.id, actorId, JSON.stringify(updatedShipment)],
      );

      await audit(db, actorId, "courier.reconciled_confirmed", {
        bookingId: latest.id,
        orderId: order.id,
        reference,
      });

      return {
        ok: true,
        bookingState: "confirmed" as CourierBookingState,
        reviewRevision: nextRevision,
      };
    } else if (v.action === "mark_failed") {
      await db.query(
        `UPDATE courier_bookings SET
          booking_state='known_rejected',
          reconciliation_reason=$1,
          updated_at=now()
        WHERE id=$2`,
        [v.reason!, latest.id],
      );

      const updatedShipment = {
        ...order.shipment,
        booking_state: "known_rejected",
        booking_id: latest.id,
      };

      await db.query(
        "UPDATE orders SET shipment=$1, review_revision=$2 WHERE id=$3",
        [JSON.stringify(updatedShipment), nextRevision, order.id],
      );

      await audit(db, actorId, "courier.reconciled_failed", {
        bookingId: latest.id,
        orderId: order.id,
        reason: v.reason,
      });

      return {
        ok: true,
        bookingState: "known_rejected" as CourierBookingState,
        reviewRevision: nextRevision,
      };
    } else if (v.action === "check_provider") {
      const adapter = resolveCourierAdapter(latest.provider, options?.customAdapter);
      const statusRes = await adapter.checkStatus(order.id, latest.consignment_id);

      if (statusRes.found && (statusRes.trackingCode || statusRes.consignmentId)) {
        const reference = statusRes.trackingCode || statusRes.consignmentId!;
        await db.query(
          `UPDATE courier_bookings SET
            booking_state='confirmed',
            consignment_id=$1,
            tracking_code=$2,
            courier_reference=$3,
            reconciliation_reason='Confirmed via provider status API',
            updated_at=now()
          WHERE id=$4`,
          [statusRes.consignmentId || null, statusRes.trackingCode || null, reference, latest.id],
        );

        const updatedShipment = {
          ...order.shipment,
          provider: latest.provider,
          courier: latest.provider === "steadfast" ? "Steadfast Courier" : latest.provider,
          reference,
          status: "recorded",
          source: "automated",
          booking_state: "confirmed",
          booking_id: latest.id,
        };

        await db.query(
          "UPDATE orders SET shipment=$1, review_revision=$2 WHERE id=$3",
          [JSON.stringify(updatedShipment), nextRevision, order.id],
        );

        await audit(db, actorId, "courier.reconciled_provider_check_confirmed", {
          bookingId: latest.id,
          orderId: order.id,
          reference,
        });

        return {
          ok: true,
          bookingState: "confirmed" as CourierBookingState,
          reviewRevision: nextRevision,
        };
      } else {
        // Provider confirmed order does not exist at carrier
        await db.query(
          `UPDATE courier_bookings SET
            booking_state='known_rejected',
            reconciliation_reason='Provider returned 404/not found; no consignment exists',
            updated_at=now()
          WHERE id=$1`,
          [latest.id],
        );

        const updatedShipment = {
          ...order.shipment,
          booking_state: "known_rejected",
          booking_id: latest.id,
        };

        await db.query(
          "UPDATE orders SET shipment=$1, review_revision=$2 WHERE id=$3",
          [JSON.stringify(updatedShipment), nextRevision, order.id],
        );

        await audit(db, actorId, "courier.reconciled_provider_check_not_found", {
          bookingId: latest.id,
          orderId: order.id,
        });

        return {
          ok: true,
          bookingState: "known_rejected" as CourierBookingState,
          reviewRevision: nextRevision,
        };
      }
    }
    throw new Error("Unsupported reconciliation action");
  });
}

/** Record manual shipment snapshot with durable booking lifecycle compatibility */
export async function recordManualCourierBooking(
  db: DB,
  order: any,
  input: {
    courier: string;
    reference: string;
    provider?: CourierId;
    status?: string;
    cost?: number;
    costRecorded?: boolean;
    notes?: string;
    dispatched_at?: string;
  },
  actorId: string,
) {
  const provider = input.provider ?? order.shipment?.provider ?? "manual";

  // Check if booking reference exists
  if (input.reference) {
    const bookingId = "CB-MANUAL-" + randomUUID().slice(0, 8).toUpperCase();
    await db.query(
      `INSERT INTO courier_bookings (
        id, order_id, provider, booking_state, idempotency_key,
        courier_reference, tracking_code, actor, created_at, updated_at
      ) VALUES ($1, $2, $3, 'manually_recorded', $4, $5, $5, $6, now(), now())
      ON CONFLICT (idempotency_key) DO UPDATE SET
        courier_reference=EXCLUDED.courier_reference,
        updated_at=now()`,
      [
        bookingId,
        order.id,
        provider,
        `manual:${order.id}:${input.reference}`,
        input.reference,
        actorId,
      ],
    );
  }
}
