-- Operator-owned runtime provisioning after migrations 001–016.
-- Supply runtime_role as a psql variable for the application's login role.
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;

CREATE VIEW public.runtime_migration_evidence WITH (security_barrier = true) AS
SELECT count(*)::int AS applied,
       encode(sha256(convert_to(
         string_agg(filename || ':' || checksum, E'\n' ORDER BY filename COLLATE "C"),
         'UTF8'
       )), 'hex') AS digest
FROM public.schema_migrations
HAVING bool_and(filename ~ '^[0-9]{3}_[a-z0-9_]+[.]sql$' AND checksum ~ '^[0-9a-f]{64}$');

REVOKE ALL ON public.runtime_migration_evidence FROM PUBLIC;
-- Default ACLs on a newly created view can include named roles.
SELECT DISTINCT format('REVOKE ALL ON public.runtime_migration_evidence FROM %I', r.rolname)
FROM pg_class c
CROSS JOIN LATERAL aclexplode(c.relacl) a
JOIN pg_roles r ON r.oid = a.grantee
WHERE c.oid = 'public.runtime_migration_evidence'::regclass AND a.grantee <> c.relowner
\gexec
GRANT SELECT ON public.runtime_migration_evidence TO :"runtime_role";

-- The private application login is used only after the server authorizes the
-- operation. The order and command scope are local to the current transaction.
GRANT SELECT ON public.courier_bookings, public.courier_booking_commands TO :"runtime_role";
GRANT INSERT (id, order_id, provider, booking_state, idempotency_key, request_hash,
  courier_reference, tracking_code, cod_amount, actor, mode)
  ON public.courier_bookings TO :"runtime_role";
GRANT INSERT (key, order_id, booking_id, actor, request_hash)
  ON public.courier_booking_commands TO :"runtime_role";
GRANT UPDATE (booking_state, revision, history, updated_at, provider,
  courier_reference, tracking_code, consignment_id, error_code, error_message,
  lease_token, lease_expires_at)
  ON public.courier_bookings TO :"runtime_role";

CREATE POLICY runtime_courier_bookings_read ON public.courier_bookings
  FOR SELECT TO :"runtime_role"
  USING (order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''));
CREATE POLICY runtime_courier_bookings_insert ON public.courier_bookings
  FOR INSERT TO :"runtime_role"
  WITH CHECK (order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''));
CREATE POLICY runtime_courier_bookings_update ON public.courier_bookings
  FOR UPDATE TO :"runtime_role"
  USING (order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''))
  WITH CHECK (order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''));
CREATE POLICY runtime_courier_commands_read ON public.courier_booking_commands
  FOR SELECT TO :"runtime_role"
  USING (key::text = current_setting('gram_bazaar.courier_command', true));
CREATE POLICY runtime_courier_commands_insert ON public.courier_booking_commands
  FOR INSERT TO :"runtime_role"
  WITH CHECK (key::text = current_setting('gram_bazaar.courier_command', true)
    AND order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''));

COMMIT;
