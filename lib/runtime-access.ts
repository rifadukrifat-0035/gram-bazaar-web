import type { DB } from "./db";

export async function assertRuntimeBusinessAccess(db: DB, required: boolean) {
  const {
    rows: [config],
  } = await db.query(
    "SELECT pg_catalog.to_regclass('gram_runtime_private.runtime_access_evidence') IS NOT NULL AS installed",
  );
  if (config?.installed === false && !required) return;
  if (config?.installed !== true)
    throw new Error("Runtime grants have not been provisioned");

  // Hold relation locks through the operation, so a policy cannot drift
  // between catalog attestation and the actual row access.
  await db.query(`SELECT 1 FROM
    public.users, public.sessions, public.categories, public.products,
    public.settings, public.orders, public.inventory, public.audit, public.events,
    public.rate_limits, public.media, public.carts, public.preferences,
    public.customer_notes, public.reviews, public.shipment_events,
    public.notification_outbox, public.staff_mfa, public.mfa_challenges,
    public.mfa_recovery_codes, public.privacy_requests,
    public.courier_bookings, public.courier_booking_commands,
    gram_runtime_private.tracking_bookings, gram_runtime_private.checkout_key_collision,
    gram_runtime_private.password_accounts
    WHERE false`);
  const {
    rows: [evidence],
  } = await db.query(`SELECT e.digest,
      gram_runtime_private.runtime_access_fingerprint(current_user) AS current_digest,
      NOT pg_catalog.pg_has_role(v.relowner, 'MEMBER') AS trusted_owner
    FROM gram_runtime_private.runtime_access_evidence e
    JOIN pg_catalog.pg_class v ON v.oid = 'gram_runtime_private.runtime_access_evidence'::regclass
    WHERE v.relkind = 'v' AND v.reloptions = ARRAY['security_barrier=true']`);
  if (
    evidence?.trusted_owner !== true ||
    typeof evidence.digest !== "string" ||
    !/^[0-9a-f]{64}$/.test(evidence.digest) ||
    evidence.digest !== evidence.current_digest
  )
    throw new Error("Runtime grant or row policy drift detected");
}
