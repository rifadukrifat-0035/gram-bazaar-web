import { randomUUID } from "node:crypto";
import type { DB } from "./db";
import { audit } from "./audit";
import { isVerifiedIsolatedE2EEnv } from "./config";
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

const orderScope = "gram_bazaar.courier_order";
const commandScope = "gram_bazaar.courier_command";
// pg_get_expr renders these built-in expressions in this form on PostgreSQL.
const orderPredicate = `(order_id = NULLIF(current_setting('${orderScope}'::text, true), ''::text))`;
const commandPredicate = `((key)::text = current_setting('${commandScope}'::text, true))`;
const courierPolicies = [
  ["courier_bookings", "r", orderPredicate, null],
  ["courier_bookings", "a", null, orderPredicate],
  ["courier_bookings", "w", orderPredicate, orderPredicate],
  [
    "courier_booking_commands",
    "r",
    `(${commandPredicate} AND ${orderPredicate})`,
    null,
  ],
  [
    "courier_booking_commands",
    "a",
    null,
    `(${commandPredicate} AND ${orderPredicate})`,
  ],
];

// Compare the stored query as well as its owner, dependency and ACL. A
// security-barrier view with a different body or a bypassing owner is unsafe.
// PostgreSQL 17 gives the creating table owner an admin-only membership.
const collisionViewDefinition = `SELECT CASE WHEN ((NULLIF(current_setting('${orderScope}'::text, true), ''::text) IS NOT NULL) AND (NULLIF(current_setting('${commandScope}'::text, true), ''::text) IS NOT NULL)) THEN (EXISTS ( SELECT 1 FROM courier_booking_commands WHERE (courier_booking_commands.key = (NULLIF(current_setting('${commandScope}'::text, true), ''::text))::uuid))) ELSE NULL::boolean END AS occupied;`;

async function assertCourierCollisionLookup(db: DB) {
  // Pin the view and its definition for the current operation. WHERE false
  // resolves SQL permissions without inspecting either the receipt or its key.
  await db.query(
    "SELECT occupied FROM gram_runtime_private.courier_command_collision WHERE false",
  );
  const {
    rows: [lookup],
  } = await db.query(
    `
    SELECT pg_catalog.pg_get_viewdef(v.oid) AS definition,
      v.relkind = 'v'
        AND v.reloptions = ARRAY['security_barrier=true']
        AND owner.rolname = 'gram_courier_collision_reader'
        AND NOT (owner.rolcanlogin OR owner.rolsuper OR owner.rolcreatedb
          OR owner.rolcreaterole OR owner.rolreplication OR owner.rolbypassrls)
        AND owner.oid <> c.relowner
        AND NOT pg_catalog.pg_has_role(current_user, owner.oid, 'MEMBER')
        AND NOT pg_catalog.has_schema_privilege(current_user, v.relnamespace, 'CREATE')
        AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_auth_members m
          WHERE m.member = owner.oid OR (m.roleid = owner.oid AND NOT (
            m.member = c.relowner AND m.admin_option
            AND NOT m.inherit_option AND NOT m.set_option
          ))
        )
        AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.aclexplode(v.relacl) a
          WHERE a.grantee <> owner.oid AND (
            a.grantee <> (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = current_user)
            OR a.privilege_type <> 'SELECT' OR a.is_grantable
          )
        )
        AND EXISTS (
          SELECT 1 FROM pg_catalog.pg_rewrite r
          JOIN pg_catalog.pg_depend d
            ON d.classid = 'pg_catalog.pg_rewrite'::regclass AND d.objid = r.oid
          WHERE r.ev_class = v.oid AND d.refclassid = 'pg_catalog.pg_class'::regclass
            AND d.refobjid = c.oid
        )
        AND NOT pg_catalog.has_table_privilege(owner.oid, c.oid,
          'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
        AND (
          SELECT array_agg(a.attname::text ORDER BY a.attname)
          FROM pg_catalog.pg_attribute a
          WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
            AND pg_catalog.has_column_privilege(owner.oid, c.oid, a.attnum, 'SELECT')
        ) = ARRAY['key']
        AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_attribute a
          WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
            AND pg_catalog.has_column_privilege(owner.oid, c.oid, a.attnum, 'INSERT,UPDATE,REFERENCES')
        )
        AND (
          SELECT count(*) = 1 AND bool_and(p.polroles = ARRAY[owner.oid]
            AND p.polcmd = 'r' AND p.polpermissive AND p.polwithcheck IS NULL
            AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) = $1)
          FROM pg_catalog.pg_policy p
          WHERE p.polrelid = c.oid AND (owner.oid = ANY(p.polroles) OR 0 = ANY(p.polroles))
        ) AS safe
    FROM pg_catalog.pg_class v
    JOIN pg_catalog.pg_roles owner ON owner.oid = v.relowner
    JOIN pg_catalog.pg_class c ON c.oid = 'public.courier_booking_commands'::regclass
    WHERE v.oid = 'gram_runtime_private.courier_command_collision'::regclass
  `,
    [commandPredicate],
  );
  const definition = lookup?.definition
    ?.trim()
    .replace(/\s+/g, " ")
    .replace(
      /\bpublic\.courier_booking_commands\b/g,
      "courier_booking_commands",
    );
  if (lookup?.safe !== true || definition !== collisionViewDefinition)
    throw new CourierVisibilityError();
}

export async function assertCourierVisibility(db: DB) {
  // Hold both relations through the caller's transaction. Policy and RLS DDL
  // need an exclusive relation lock, so filtering cannot change after proof.
  await db.query(
    "SELECT 1 FROM public.courier_bookings, public.courier_booking_commands WHERE false",
  );
  const { rows: tables } = await db.query(`
    SELECT relrowsecurity AS enabled, pg_catalog.row_security_active(oid) AS filtered
    FROM pg_catalog.pg_class
    WHERE oid IN ('public.courier_bookings'::regclass,
                  'public.courier_booking_commands'::regclass)
  `);
  if (tables.length !== 2 || tables.some((table) => table.enabled !== true))
    throw new CourierVisibilityError();
  // Local fixtures use table owners. In production require active RLS even
  // if the database identity changed after the pool's startup check.
  if (
    tables.every((table) => table.filtered === false) &&
    (process.env.NODE_ENV !== "production" || isVerifiedIsolatedE2EEnv())
  )
    return false;
  if (tables.some((table) => table.filtered !== true))
    throw new CourierVisibilityError();

  const { rows: policies } = await db.query(`
    SELECT c.relname AS relation, p.polcmd AS command, p.polpermissive AS permissive,
           p.polroles = ARRAY[(SELECT oid FROM pg_catalog.pg_roles WHERE rolname = current_user)] AS direct,
           pg_catalog.pg_get_expr(p.polqual, p.polrelid) AS predicate,
           pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) AS check,
           NOT EXISTS (
             SELECT 1 FROM pg_catalog.pg_depend d
             WHERE d.classid = 'pg_catalog.pg_policy'::regclass AND d.objid = p.oid
               AND d.refclassid IN ('pg_catalog.pg_proc'::regclass, 'pg_catalog.pg_operator'::regclass)
           ) AS built_in
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    WHERE p.polrelid IN ('public.courier_bookings'::regclass,
                         'public.courier_booking_commands'::regclass)
      AND EXISTS (
        SELECT 1 FROM pg_catalog.unnest(p.polroles) AS policy_role(oid)
        WHERE CASE WHEN policy_role.oid = 0 THEN true
          ELSE pg_catalog.pg_has_role(policy_role.oid, 'USAGE') END
      )
  `);
  // The exact policy set proves all states for the addressed order, including
  // SELECT FOR UPDATE, and the globally unique command key used for replay.
  if (
    policies.length !== courierPolicies.length ||
    !courierPolicies.every(([relation, command, predicate, check]) =>
      policies.some(
        (policy) =>
          policy.relation === relation &&
          policy.command === command &&
          policy.predicate === predicate &&
          policy.check === check &&
          policy.permissive === true &&
          policy.direct === true &&
          policy.built_in === true,
      ),
    )
  )
    throw new CourierVisibilityError();
  await assertCourierCollisionLookup(db);
  return true;
}

export async function scopeCourierOperation(db: DB, id: string, key?: string) {
  if (!(await assertCourierVisibility(db))) return false;
  if (!id || key === "") throw new CourierVisibilityError();
  const commandKey = key?.toLowerCase();
  await db.query("SELECT pg_catalog.set_config($1, $2, true)", [
    orderScope,
    id,
  ]);
  if (commandKey !== undefined)
    await db.query("SELECT pg_catalog.set_config($1, $2, true)", [
      commandScope,
      commandKey,
    ]);
  // The scope must survive to the next statement on the same transaction.
  const {
    rows: [scope],
  } = await db.query(
    "SELECT pg_catalog.current_setting($1, true) AS order_id, pg_catalog.current_setting($2, true) AS command_key",
    [orderScope, commandScope],
  );
  if (
    scope?.order_id !== id ||
    (commandKey !== undefined && scope.command_key !== commandKey)
  )
    throw new CourierVisibilityError();
  return true;
}
export async function activeCourierBooking(db: DB, id: string) {
  await scopeCourierOperation(db, id);
  return (
    (
      await db.query(
        "SELECT * FROM public.courier_bookings WHERE order_id=$1 AND booking_state=ANY($2::text[]) FOR UPDATE",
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
      "SELECT id FROM public.courier_bookings WHERE order_id=$1 AND booking_state='cancel_confirmed' AND courier_reference=$2 AND provider=$3",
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
    "UPDATE public.courier_bookings SET booking_state=$1,revision=revision+1,history=$2,updated_at=now() WHERE id=$3",
    [state, JSON.stringify([...(b.history ?? []), event]), b.id],
  );
  await audit(db, actor, "courier." + action, {
    orderId: b.order_id,
    bookingId: b.id,
    ...event,
  });
  return (
    await db.query("SELECT * FROM public.courier_bookings WHERE id=$1", [b.id])
  ).rows[0];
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
        "UPDATE public.courier_bookings SET provider=$1,courier_reference=$2,tracking_code=$2 WHERE id=$3",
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
    "INSERT INTO public.courier_bookings(id,order_id,provider,booking_state,idempotency_key,courier_reference,tracking_code,actor,mode) VALUES($1,$2,$3,'manually_recorded',$4,$5,$5,$6,'manual')",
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
