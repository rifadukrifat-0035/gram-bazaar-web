import { setRuntimeScope, withinRuntimeScope } from "./runtime-scope";
import { randomUUID, createHash } from "node:crypto";
import { z } from "./zod-config";
import type { DB } from "./db";
import { transaction } from "./db";
import {
  assertOrderAvailability,
  assertReviewRevision,
  OrderReviewError,
} from "./order-review";
import {
  type CourierBookingRequest,
  type ICourierAdapter,
  CourierProviderError,
  SteadfastCourierAdapter,
  MockCourierAdapter,
} from "./courier-adapter";
import { enqueueBusinessEvent } from "./outbox";
import { audit } from "./audit";
import {
  ACTIVE_BOOKING_STATES,
  UNRESOLVED_BOOKING_STATES,
  scopeCourierOperation,
  activeCourierBooking,
  cancelledReference,
  assertCourierCompatibility,
  courierEvent,
  CourierBookingConflictError,
  CourierDispatchError,
  CourierVisibilityError,
  manualProvider,
} from "./courier-safety";
export {
  ACTIVE_BOOKING_STATES,
  CourierBookingConflictError,
  CourierDispatchError,
} from "./courier-safety";
const revision = z.number().int().nonnegative().max(2147483646);
export const bookCourierPayloadSchema = z
  .object({
    provider: z.enum(["steadfast", "pathao", "manual"]),
    expectedRevision: revision,
    idempotencyKey: z.string().uuid().optional(),
    mode: z.enum(["manual", "automatic"]).default("automatic"),
    note: z.string().trim().max(500).optional(),
  })
  .strict();
export const bookCourierSchema = bookCourierPayloadSchema.extend({
  orderId: z.string().min(1).max(80),
});
export const dispatchReconcileActionSchema = z
  .object({
    action: z.enum([
      "confirm",
      "mark_failed",
      "check_provider",
      "mark_unknown",
      "cancel_verified",
      "cancel_prepare",
      "cancel_resume",
      "legacy_cancel_prepare",
      "legacy_cancel_verified",
    ]),
    reference: z.string().trim().max(150).optional(),
    reason: z.string().trim().min(8).max(500).optional(),
    outcomeVerified: z.literal(true).optional(),
    idempotencyKey: z.string().uuid().optional(),
    bookingId: z.string().max(80).optional(),
    expectedShipment: z.record(z.string().max(50), z.unknown()).optional(),
  })
  .strict();
export const reconcileCourierSchema = dispatchReconcileActionSchema.extend({
  orderId: z.string().min(1).max(80),
  expectedRevision: revision,
});
const resultSchema = z
  .object({
    success: z.literal(true),
    consignmentId: z.string().trim().min(1).max(150).optional(),
    trackingCode: z.string().trim().min(1).max(150).optional(),
    courierReference: z.string().trim().min(1).max(150).optional(),
    status: z.string().trim().min(1).max(100),
    rawResponse: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .refine(
    (v) => !!(v.consignmentId || v.trackingCode || v.courierReference),
    "A verified reference is required",
  );
const statusSchema = z
  .object({
    found: z.boolean(),
    consignmentId: z.string().trim().min(1).max(150).optional(),
    trackingCode: z.string().trim().min(1).max(150).optional(),
    deliveryStatus: z.string().trim().max(100).optional(),
    rawResponse: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
const requestSchema = z
  .object({
    orderId: z.string().min(1).max(80),
    invoice: z.string().min(1).max(80),
    recipient: z
      .object({
        name: z.string().trim().min(1).max(100),
        phone: z.string().regex(/^01[3-9]\d{8}$/),
        address: z.string().trim().min(1).max(1000),
        district: z.string().trim().min(1).max(100),
        division: z.string().trim().min(1).max(100),
      })
      .strict(),
    weightGrams: z.number().int().positive().max(100000000),
    codAmount: z.number().finite().nonnegative().max(10000000),
    deliveryType: z.enum(["home", "hub"]),
    note: z.string().max(500).optional(),
    idempotencyKey: z.string().uuid(),
  })
  .strict();
export async function lockDispatchActor(db: DB, actorId: string) {
  const u = (
    await db.query("SELECT role FROM users WHERE id=$1 FOR SHARE", [actorId])
  ).rows[0];
  if (!u || !["owner", "admin", "orders"].includes(u.role))
    throw Error("Forbidden");
  setRuntimeScope({ role: u.role });
  return u.role as string;
}
export async function lockDispatchOrder(db: DB, id: string) {
  const o = (
    await db.query("SELECT * FROM orders WHERE id=$1 FOR UPDATE", [id])
  ).rows[0];
  if (!o) throw Error("Order not found");
  return o;
}
export async function getLatestBooking(db: DB, id: string) {
  await scopeCourierOperation(db, id);
  return latestBooking(db, id);
}
async function latestBooking(db: DB, id: string) {
  return (
    (
      await db.query(
        "SELECT * FROM public.courier_bookings WHERE order_id=$1 ORDER BY (booking_state=ANY($2::text[])) DESC,created_at DESC,id DESC LIMIT 1",
        [id, ACTIVE_BOOKING_STATES],
      )
    ).rows[0] ?? null
  );
}
export async function assertDispatchEligibility(db: DB, o: any, latest?: any) {
  if (o.review_status !== "approved")
    throw new OrderReviewError(
      "Admin verification is required before courier dispatch booking",
    );
  if (!["ready", "failed"].includes(o.status))
    throw new OrderReviewError(
      "Order must be in ready or failed fulfillment status for courier booking",
    );
  if (latest && ACTIVE_BOOKING_STATES.includes(latest.booking_state)) {
    if (UNRESOLVED_BOOKING_STATES.includes(latest.booking_state))
      throw new CourierBookingConflictError(
        "Courier booking outcome is ambiguous; reconciliation is required before dispatching",
      );
    throw new CourierBookingConflictError(
      "An active courier booking already exists for this order",
    );
  }
  if (o.shipment?.reference && !(await cancelledReference(db, o)))
    throw new CourierBookingConflictError(
      "Reconcile the existing manual reference before another booking",
    );
  await assertOrderAvailability(db, o);
}
export function assertCourierProductCompatibility(o: any, provider: string) {
  for (const item of o.items)
    if (
      item.delivery_rules?.couriers &&
      !item.delivery_rules.couriers.includes(provider)
    )
      throw new CourierDispatchError(
        "Courier is incompatible with ordered product",
        "INCOMPATIBLE_COURIER",
      );
}
export function resolveCourierAdapter(
  provider: string,
  custom?: ICourierAdapter,
) {
  return (
    custom ??
    (provider === "steadfast"
      ? new SteadfastCourierAdapter()
      : new MockCourierAdapter({ mode: "disabled" }))
  );
}
function fingerprint(kind: string, v: any, actor: string) {
  return createHash("sha256")
    .update(JSON.stringify({ kind, ...v, idempotencyKey: undefined, actor }))
    .digest("hex");
}
function summary(b: any, o: any, replayed = false) {
  return {
    ok: true,
    replayed,
    bookingId: b.id,
    bookingState: b.booking_state,
    reference: b.courier_reference ?? undefined,
    reviewRevision: o.review_revision,
  };
}
async function replay(
  db: DB,
  key: string,
  id: string,
  actor: string,
  hash: string,
  o: any,
  scoped: boolean,
) {
  const r = (
    await db.query(
      scoped
        ? "SELECT booking_id,actor,request_hash FROM public.courier_booking_commands WHERE key=$1"
        : "SELECT booking_id,actor,request_hash FROM public.courier_booking_commands WHERE key=$1 AND order_id=$2",
      scoped ? [key] : [key, id],
    )
  ).rows[0];
  if (!r) {
    const {
      rows: [collision],
    } = await db.query(
      scoped
        ? "SELECT occupied FROM gram_runtime_private.courier_command_collision"
        : "SELECT EXISTS (SELECT 1 FROM public.courier_booking_commands WHERE key=$1) AS occupied",
      scoped ? [] : [key],
    );
    if (collision?.occupied === false) return null;
    if (collision?.occupied !== true) throw new CourierVisibilityError();
  }
  if (!r || r.actor !== actor || r.request_hash !== hash)
    throw new CourierBookingConflictError(
      "Idempotency key belongs to another action",
    );
  const b = (
    await db.query("SELECT * FROM public.courier_bookings WHERE id=$1", [
      r.booking_id,
    ])
  ).rows[0];
  if (!b) throw new CourierVisibilityError();
  return summary(b, o, true);
}
async function receipt(
  db: DB,
  key: string,
  b: any,
  actor: string,
  hash: string,
) {
  await db.query(
    "INSERT INTO public.courier_booking_commands(key,order_id,booking_id,actor,request_hash) VALUES($1,$2,$3,$4,$5)",
    [key, b.order_id, b.id, actor, hash],
  );
}
async function bump(db: DB, o: any) {
  await db.query(
    "UPDATE orders SET review_revision=review_revision+1 WHERE id=$1",
    [o.id],
  );
  o.review_revision++;
}
async function bounded<T>(fn: () => Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(fn),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new CourierProviderError(
                "Courier response timed out",
                "NETWORK_TIMEOUT",
              ),
            ),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
function category(error: unknown) {
  const allowed = [
    "VALIDATION_ERROR",
    "AUTHENTICATION_ERROR",
    "INTEGRATION_DISABLED",
    "DUPLICATE_INVOICE",
    "NETWORK_TIMEOUT",
    "NETWORK_ERROR",
    "PROVIDER_ERROR",
  ];
  return error instanceof CourierProviderError &&
    allowed.includes(error.errorType)
    ? error.errorType
    : "UNKNOWN";
}
async function saveReference(
  db: DB,
  o: any,
  b: any,
  reference: string,
  actor: string,
  source: string,
) {
  const value = {
    ...o.shipment,
    provider: b.provider,
    courier:
      b.provider === "steadfast"
        ? "Steadfast Courier"
        : o.shipment?.courier || b.provider,
    reference,
    status: ["awaiting", "confirmed", "packing", "ready", "failed"].includes(
      o.status,
    )
      ? "recorded"
      : (o.shipment?.status ?? "recorded"),
    source,
    booking_state: source === "manual" ? "manually_recorded" : "confirmed",
    booking_id: b.id,
  };
  await db.query("UPDATE orders SET shipment=$1 WHERE id=$2", [
    JSON.stringify(value),
    o.id,
  ]);
  const id = randomUUID();
  await db.query(
    "INSERT INTO shipment_events(id,order_id,actor,detail) VALUES($1,$2,$3,$4)",
    [id, o.id, actor, JSON.stringify(value)],
  );
  await enqueueBusinessEvent(db, {
    key: `courier:${b.id}:${b.revision}:reference`,
    kind: "shipment_updated",
    orderId: o.id,
    locale: o.locale ?? "bn",
  });
}
async function quarantine(
  id: string,
  orderId: string,
  token: string,
  actor: string,
  error: unknown,
  reference?: string,
) {
  return transaction(async (db) => {
    const o = await lockDispatchOrder(db, orderId);
    await scopeCourierOperation(db, o.id);
    const b = (
      await db.query(
        "SELECT * FROM public.courier_bookings WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (b.lease_token !== token || b.booking_state !== "processing") {
      await audit(db, actor, "courier.late_result_quarantined", {
        orderId: o.id,
        bookingId: id,
        code: category(error),
      });
      return;
    }
    const code = category(error);
    const state = reference
      ? "reconciliation_required"
      : [
            "VALIDATION_ERROR",
            "AUTHENTICATION_ERROR",
            "INTEGRATION_DISABLED",
          ].includes(code)
        ? "known_rejected"
        : "outcome_unknown";
    await db.query(
      "UPDATE public.courier_bookings SET error_code=$1,error_message=$2,lease_token=NULL,lease_expires_at=NULL,courier_reference=COALESCE($3,courier_reference) WHERE id=$4",
      [
        code,
        state === "known_rejected"
          ? "Booking was refused before acceptance."
          : "Provider outcome requires independent reconciliation.",
        reference ?? null,
        id,
      ],
    );
    await courierEvent(db, b, state, actor, "provider_outcome_quarantined", {
      code,
    });
  });
}
/** Intent and each write are short transactions. The sole fixture call is outside them. */
export async function initiateCourierBooking(
  input: z.input<typeof bookCourierSchema>,
  actorId: string,
  options?: { customAdapter?: ICourierAdapter; timeoutMs?: number },
) {
  const v = bookCourierSchema.parse(input);
  return withinRuntimeScope({ operation: "order-work", account: actorId, order: v.orderId },
    () => initiateCourierBookingScoped(v, actorId, options));
}
async function initiateCourierBookingScoped(
  v: z.output<typeof bookCourierSchema>,
  actorId: string,
  options?: { customAdapter?: ICourierAdapter; timeoutMs?: number },
) {
  const
    key = v.idempotencyKey ?? randomUUID(),
    hash = fingerprint("book", v, actorId),
    manual = v.mode === "manual" || v.provider === "manual";
  if (!manual && !options?.customAdapter)
    throw new CourierProviderError(
      "Automated courier booking is disabled pending verified contracts and merchant authorization.",
      "INTEGRATION_DISABLED",
    );
  const timeout = z
    .number()
    .int()
    .min(10)
    .max(10000)
    .parse(options?.timeoutMs ?? 10000);
  let initial: any;
  try {
    initial = await transaction(async (db) => {
      await lockDispatchActor(db, actorId);
      const o = await lockDispatchOrder(db, v.orderId);
      const scoped = await scopeCourierOperation(db, o.id, key);
      const prior = await replay(db, key, v.orderId, actorId, hash, o, scoped);
      if (prior) return { prior };
      assertReviewRevision(o, v.expectedRevision);
      const active = await activeCourierBooking(db, o.id);
      await assertDispatchEligibility(db, o, active);
      assertCourierProductCompatibility(o, v.provider);
      await assertCourierCompatibility(db, o, v.provider);
      const id = "CB-" + randomUUID();
      let request: CourierBookingRequest | undefined;
      if (!manual)
        request = requestSchema.parse({
          orderId: o.id,
          invoice: id,
          recipient: {
            name: o.customer.name,
            phone: o.customer.phone,
            address: o.method === "hub" ? o.customer.hub : o.customer.address,
            district: o.customer.district,
            division: o.customer.division,
          },
          weightGrams: o.items.reduce(
            (n: number, i: any) => n + i.weight * i.quantity,
            0,
          ),
          codAmount: o.payment === "pending" ? o.total / 100 : 0,
          deliveryType: o.method,
          note: v.note,
          idempotencyKey: key,
        });
      await db.query(
        "INSERT INTO public.courier_bookings(id,order_id,provider,booking_state,idempotency_key,request_hash,cod_amount,actor,mode) VALUES($1,$2,$3,'booking_requested',$4,$5,$6,$7,$8)",
        [
          id,
          o.id,
          v.provider,
          key,
          hash,
          o.payment === "pending" ? o.total : 0,
          actorId,
          manual ? "manual" : "fixture",
        ],
      );
      let b = (
        await db.query("SELECT * FROM public.courier_bookings WHERE id=$1", [
          id,
        ])
      ).rows[0];
      b = await courierEvent(
        db,
        b,
        "booking_requested",
        actorId,
        manual ? "manual_intent_recorded" : "fixture_intent_recorded",
      );
      await receipt(db, key, b, actorId, hash);
      await bump(db, o);
      return { b, o, request };
    });
  } catch (e: any) {
    if (e?.code === "23505") throw new CourierBookingConflictError();
    throw e;
  }
  if (initial.prior) return initial.prior;
  if (manual) return summary(initial.b, initial.o);
  const token = randomUUID();
  await transaction(async (db) => {
    await lockDispatchActor(db, actorId);
    const o = await lockDispatchOrder(db, v.orderId);
    const b = await activeCourierBooking(db, o.id);
    if (!b || b.id !== initial.b.id || b.booking_state !== "booking_requested")
      throw new CourierBookingConflictError();
    await db.query(
      "UPDATE public.courier_bookings SET lease_token=$1,lease_expires_at=$2 WHERE id=$3",
      [token, new Date(Date.now() + timeout + 1000), b.id],
    );
    await courierEvent(
      db,
      b,
      "processing",
      actorId,
      "fixture_submission_started",
    );
  });
  let verifiedReference: string | undefined;
  try {
    const raw = await bounded(
      () => options!.customAdapter!.book(initial.request, timeout),
      timeout,
    );
    const parsed = resultSchema.parse(raw);
    verifiedReference =
      parsed.courierReference ?? parsed.trackingCode ?? parsed.consignmentId!;
    const saved = await transaction(async (db) => {
      const actor = (
        await db.query("SELECT role FROM users WHERE id=$1 FOR SHARE", [
          actorId,
        ])
      ).rows[0];
      const o = await lockDispatchOrder(db, v.orderId);
      const b = await activeCourierBooking(db, o.id);
      if (
        !actor ||
        !["owner", "admin", "orders"].includes(actor.role) ||
        !b ||
        b.id !== initial.b.id ||
        b.booking_state !== "processing" ||
        b.lease_token !== token ||
        Date.parse(b.lease_expires_at) <= Date.now()
      )
        throw new CourierBookingConflictError();
      await db.query(
        "UPDATE public.courier_bookings SET courier_reference=$1,tracking_code=$2,consignment_id=$3,lease_token=NULL,lease_expires_at=NULL,error_code=NULL,error_message=NULL WHERE id=$4",
        [
          verifiedReference,
          parsed.trackingCode ?? null,
          parsed.consignmentId ?? null,
          b.id,
        ],
      );
      const updated = await courierEvent(
        db,
        b,
        "confirmed",
        actorId,
        "fixture_result_confirmed",
        { reference: verifiedReference },
      );
      await saveReference(
        db,
        o,
        updated,
        verifiedReference!,
        actorId,
        "fixture",
      );
      return summary(updated, o);
    });
    return saved;
  } catch (error) {
    try {
      await quarantine(
        initial.b.id,
        v.orderId,
        token,
        actorId,
        error,
        verifiedReference,
      );
    } catch {
      /* Durable processing intent continues to fence all retries when storage itself fails. */
    }
    throw new CourierDispatchError(
      [
        "VALIDATION_ERROR",
        "AUTHENTICATION_ERROR",
        "INTEGRATION_DISABLED",
      ].includes(category(error))
        ? "Courier booking was refused. Review before a deliberate new attempt."
        : "Courier booking outcome unknown. Independent reconciliation is required before retrying.",
      verifiedReference
        ? "RECONCILIATION_REQUIRED"
        : [
              "VALIDATION_ERROR",
              "AUTHENTICATION_ERROR",
              "INTEGRATION_DISABLED",
            ].includes(category(error))
          ? category(error)
          : "OUTCOME_UNKNOWN",
    );
  }
}
/** External lookup is detached from DB locks; an empty lookup never permits rebooking. */
export async function reconcileCourierBooking(
  input: z.input<typeof reconcileCourierSchema>,
  actorId: string,
  options?: { customAdapter?: ICourierAdapter; timeoutMs?: number },
) {
  const v = reconcileCourierSchema.parse(input);
  return withinRuntimeScope({ operation: "order-work", account: actorId, order: v.orderId },
    () => reconcileCourierBookingScoped(v, actorId, options));
}
async function reconcileCourierBookingScoped(
  v: z.output<typeof reconcileCourierSchema>,
  actorId: string,
  options?: { customAdapter?: ICourierAdapter; timeoutMs?: number },
) {
  const
    key = v.idempotencyKey ?? randomUUID(),
    hash = fingerprint("reconcile", v, actorId);
  let observed: any;
  if (v.action === "check_provider") {
    if (!options?.customAdapter)
      throw new CourierProviderError(
        "Provider status polling is disabled pending separately verified activation.",
        "INTEGRATION_DISABLED",
      );
    const timeout = z
      .number()
      .int()
      .min(10)
      .max(10000)
      .parse(options.timeoutMs ?? 10000);
    const token = randomUUID();
    try {
      observed = await transaction(async (db) => {
        await lockDispatchActor(db, actorId);
        const o = await lockDispatchOrder(db, v.orderId);
        const scoped = await scopeCourierOperation(db, o.id, key);
        const prior = await replay(
          db,
          key,
          v.orderId,
          actorId,
          hash,
          o,
          scoped,
        );
        if (prior) return { prior };
        assertReviewRevision(o, v.expectedRevision);
        const b = await activeCourierBooking(db, o.id);
        if (
          !b ||
          !UNRESOLVED_BOOKING_STATES.includes(b.booking_state) ||
          ["cancel_requested", "cancel_unknown", "cancel_failed"].includes(
            b.booking_state,
          )
        )
          throw new CourierBookingConflictError();
        if (b.lease_token && Date.parse(b.lease_expires_at) > Date.now())
          throw new CourierBookingConflictError(
            "Booking processing is still in flight",
          );
        // Commit the globally unique command before releasing the locks and
        // polling. A cross-order race must lose before either provider call.
        await receipt(db, key, b, actorId, hash);
        await db.query(
          "UPDATE public.courier_bookings SET lease_token=$1,lease_expires_at=$2 WHERE id=$3",
          [token, new Date(Date.now() + timeout + 1000), b.id],
        );
        return { b, token };
      });
    } catch (error: any) {
      if (error?.code === "23505") throw new CourierBookingConflictError();
      throw error;
    }
    if (observed.prior) return observed.prior;
    try {
      observed.status = statusSchema.parse(
        await bounded(
          () =>
            options.customAdapter!.checkStatus(
              observed.b.id,
              observed.b.consignment_id,
            ),
          timeout,
        ),
      );
    } catch {
      observed.status = { found: false };
    }
  }
  try {
    return await transaction(async (db) => {
      const role = await lockDispatchActor(db, actorId);
      if (
        [
          "mark_failed",
          "cancel_verified",
          "cancel_prepare",
          "cancel_resume",
          "legacy_cancel_prepare",
          "legacy_cancel_verified",
        ].includes(v.action) &&
        !["owner", "admin"].includes(role)
      )
        throw Error("Forbidden");
      const o = await lockDispatchOrder(db, v.orderId);
      const scoped = await scopeCourierOperation(db, o.id, key);
      if (!observed) {
        const prior = await replay(
          db,
          key,
          v.orderId,
          actorId,
          hash,
          o,
          scoped,
        );
        if (prior) return prior;
      }
      assertReviewRevision(o, v.expectedRevision);
      let b = await activeCourierBooking(db, o.id);
      if (
        ["legacy_cancel_verified", "legacy_cancel_prepare"].includes(v.action)
      ) {
        if (
          b ||
          !o.shipment?.reference ||
          (await cancelledReference(db, o)) ||
          !["awaiting", "confirmed", "packing", "ready", "failed"].includes(
            o.status,
          )
        )
          throw new CourierBookingConflictError();
        if (v.action === "legacy_cancel_verified")
          z.literal(true).parse(v.outcomeVerified);
        const reason = z.string().trim().min(8).max(500).parse(v.reason);
        const expected = z
          .record(z.string().max(50), z.unknown())
          .parse(v.expectedShipment);
        if (
          !(
            await db.query(
              "SELECT shipment=$1::jsonb AS matches FROM orders WHERE id=$2",
              [JSON.stringify(expected), o.id],
            )
          ).rows[0]?.matches
        )
          throw new CourierBookingConflictError();
        const id = "CB-LEGACY-" + randomUUID();
        await db.query(
          "INSERT INTO public.courier_bookings(id,order_id,provider,booking_state,idempotency_key,courier_reference,actor,mode) VALUES($1,$2,$3,$7,$4,$5,$6,'manual')",
          [
            id,
            o.id,
            manualProvider(o.shipment.provider),
            key,
            o.shipment.reference,
            actorId,
            v.action === "legacy_cancel_prepare"
              ? "cancel_requested"
              : "cancel_confirmed",
          ],
        );
        b = (
          await db.query("SELECT * FROM public.courier_bookings WHERE id=$1", [
            id,
          ])
        ).rows[0];
        b = await courierEvent(
          db,
          b,
          v.action === "legacy_cancel_prepare"
            ? "cancel_requested"
            : "cancel_confirmed",
          actorId,
          v.action === "legacy_cancel_prepare"
            ? "legacy_external_cancellation_review_started"
            : "legacy_external_cancellation_verified",
          { reason },
        );
      } else {
        if (!b) throw new CourierBookingConflictError();
        if (
          !observed &&
          b.lease_token &&
          Date.parse(b.lease_expires_at) > Date.now()
        )
          throw new CourierBookingConflictError(
            "Booking processing is still in flight",
          );
        if (v.action === "mark_unknown") {
          if (b.booking_state !== "booking_requested" || b.mode !== "manual")
            throw new CourierBookingConflictError();
          b = await courierEvent(
            db,
            b,
            "outcome_unknown",
            actorId,
            "manual_outcome_unknown",
            { reason: z.string().trim().min(8).max(500).parse(v.reason) },
          );
        } else if (v.action === "cancel_prepare") {
          if (
            !["confirmed", "manually_recorded"].includes(b.booking_state) ||
            b.id !== v.bookingId ||
            !["awaiting", "confirmed", "packing", "ready", "failed"].includes(
              o.status,
            )
          )
            throw new CourierBookingConflictError();
          const expected = z
            .record(z.string().max(50), z.unknown())
            .parse(v.expectedShipment);
          if (
            !(
              await db.query(
                "SELECT shipment=$1::jsonb AS matches FROM orders WHERE id=$2",
                [JSON.stringify(expected), o.id],
              )
            ).rows[0]?.matches
          )
            throw new CourierBookingConflictError();
          b = await courierEvent(
            db,
            b,
            "cancel_requested",
            actorId,
            "external_cancellation_review_started",
            { reason: z.string().trim().min(8).max(500).parse(v.reason) },
          );
        } else if (["cancel_verified", "cancel_resume"].includes(v.action)) {
          if (
            !["cancel_requested", "cancel_unknown", "cancel_failed"].includes(
              b.booking_state,
            ) ||
            b.id !== v.bookingId ||
            !["awaiting", "confirmed", "packing", "ready", "failed"].includes(
              o.status,
            )
          )
            throw new CourierBookingConflictError();
          if (
            v.action === "cancel_resume" &&
            (!b.courier_reference ||
              b.courier_reference !== o.shipment?.reference)
          )
            throw new CourierBookingConflictError();
          z.literal(true).parse(v.outcomeVerified);
          const expected = z
            .record(z.string().max(50), z.unknown())
            .parse(v.expectedShipment);
          if (
            !(
              await db.query(
                "SELECT shipment=$1::jsonb AS matches FROM orders WHERE id=$2",
                [JSON.stringify(expected), o.id],
              )
            ).rows[0]?.matches
          )
            throw new CourierBookingConflictError();
          b = await courierEvent(
            db,
            b,
            v.action === "cancel_resume"
              ? "manually_recorded"
              : "cancel_confirmed",
            actorId,
            v.action === "cancel_resume"
              ? "external_booking_still_active_verified"
              : "external_cancellation_verified",
            { reason: z.string().trim().min(8).max(500).parse(v.reason) },
          );
        } else {
          if (!UNRESOLVED_BOOKING_STATES.includes(b.booking_state))
            throw new CourierBookingConflictError();
          if (
            ["cancel_requested", "cancel_unknown", "cancel_failed"].includes(
              b.booking_state,
            )
          )
            throw new CourierBookingConflictError(
              "Only verified supervisor cancellation can resolve this cancellation review",
            );
          if (v.action === "mark_failed") {
            z.literal(true).parse(v.outcomeVerified);
            b = await courierEvent(
              db,
              b,
              "known_rejected",
              actorId,
              "absence_independently_verified",
              { reason: z.string().trim().min(8).max(500).parse(v.reason) },
            );
          } else if (v.action === "confirm") {
            z.literal(true).parse(v.outcomeVerified);
            const ref = z.string().trim().min(1).max(150).parse(v.reference);
            const expected = z
              .record(z.string().max(50), z.unknown())
              .parse(v.expectedShipment);
            if (
              !(
                await db.query(
                  "SELECT shipment=$1::jsonb AS matches FROM orders WHERE id=$2",
                  [JSON.stringify(expected), o.id],
                )
              ).rows[0]?.matches
            )
              throw new CourierBookingConflictError();
            await db.query(
              "UPDATE public.courier_bookings SET courier_reference=$1,tracking_code=$1,lease_token=NULL,lease_expires_at=NULL WHERE id=$2",
              [ref, b.id],
            );
            b = await courierEvent(
              db,
              b,
              "manually_recorded",
              actorId,
              "reference_manually_verified",
              { reference: ref },
            );
            await saveReference(db, o, b, ref, actorId, "manual");
          } else if (v.action === "check_provider") {
            if (
              !observed ||
              observed.b.id !== b.id ||
              observed.b.revision !== b.revision ||
              observed.token !== b.lease_token
            )
              throw new CourierBookingConflictError();
            const status = observed.status,
              ref = status.trackingCode ?? status.consignmentId;
            if (status.found && ref) {
              await db.query(
                "UPDATE public.courier_bookings SET courier_reference=$1,tracking_code=$2,consignment_id=$3 WHERE id=$4",
                [
                  ref,
                  status.trackingCode ?? null,
                  status.consignmentId ?? null,
                  b.id,
                ],
              );
              b = await courierEvent(
                db,
                b,
                "confirmed",
                actorId,
                "fixture_lookup_confirmed",
                { reference: ref },
              );
              await saveReference(db, o, b, ref, actorId, "fixture");
            } else
              b = await courierEvent(
                db,
                b,
                "outcome_unknown",
                actorId,
                "lookup_inconclusive",
              );
          }
        }
      }
      await db.query(
        "UPDATE public.courier_bookings SET lease_token=NULL,lease_expires_at=NULL WHERE id=$1",
        [b.id],
      );
      if (!observed) await receipt(db, key, b, actorId, hash);
      await bump(db, o);
      return summary(b, o);
    });
  } catch (error: any) {
    if (error?.code === "23505") throw new CourierBookingConflictError();
    throw error;
  }
}

/** Private read projection; no recipient duplicate, payload hash or command key. */
export async function courierSnapshot(db: DB, o: any) {
  await scopeCourierOperation(db, o.id);
  const rows = (
    await db.query(
      "SELECT id,order_id,provider,booking_state,courier_reference,tracking_code,consignment_id,cod_amount,error_code,error_message,reconciliation_reason,actor,created_at,updated_at,revision,mode,history FROM public.courier_bookings WHERE order_id=$1 ORDER BY created_at DESC,id DESC LIMIT 25",
      [o.id],
    )
  ).rows;
  const latest = await latestBooking(db, o.id);
  const active =
    latest && ACTIVE_BOOKING_STATES.includes(latest.booking_state)
      ? latest
      : null;
  const cancelled = await cancelledReference(db, o),
    legacy = !!o.shipment?.reference && !active && !cancelled;
  return {
    courierBooking: latest
      ? (rows.find((b: any) => b.id === latest.id) ?? {
          id: latest.id,
          booking_state: latest.booking_state,
          provider: latest.provider,
        })
      : null,
    courierBookings: rows,
    bookingSafety: {
      active: !!active,
      legacyReference: legacy,
      beginAllowed:
        o.review_status === "approved" &&
        ["ready", "failed"].includes(o.status) &&
        !active &&
        !legacy,
      blockedReview: !!active || legacy,
      dispatchBlocked:
        (!!active &&
          UNRESOLVED_BOOKING_STATES.includes(active.booking_state)) ||
        (!active && cancelled),
      automationEnabled: false,
    },
  };
}
