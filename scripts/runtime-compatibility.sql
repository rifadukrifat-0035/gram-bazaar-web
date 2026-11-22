-- Operator-owned runtime provisioning after migrations 001–016.
-- Supply runtime_role as a psql variable for the application's login role.
\set ON_ERROR_STOP on
\if :{?install_business_access}
\else
\set install_business_access false
\endif
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;

\if :install_business_access
-- The full policy package is a one-time operator action after all migrations.
-- Role names are values here and quoted identifiers in the GRANT statements.
SELECT pg_catalog.set_config('gram_bazaar.install_operator', :'operator_role', true);
SELECT pg_catalog.set_config('gram_bazaar.install_runtime', :'runtime_role', true);
DO $install$
DECLARE
  login pg_roles%ROWTYPE;
BEGIN
  IF current_user <> current_setting('gram_bazaar.install_operator') THEN
    RAISE EXCEPTION 'Runtime provisioning requires the explicit operator role';
  END IF;
  SELECT * INTO STRICT login FROM pg_roles
    WHERE rolname = current_setting('gram_bazaar.install_runtime');
  IF NOT login.rolcanlogin OR login.rolsuper OR login.rolcreatedb
    OR login.rolcreaterole OR login.rolreplication OR login.rolbypassrls
    OR login.rolname = current_user
    -- Reject every outbound membership, including SET-only and indirect paths.
    -- Permit the verified operator's inbound Dashboard ADMIN grant only.
    OR EXISTS (
      SELECT 1 FROM pg_auth_members m
      WHERE m.member = login.oid OR (m.roleid = login.oid AND NOT (
        m.member = (SELECT oid FROM pg_roles WHERE rolname = current_user)
        AND m.admin_option AND NOT m.inherit_option AND NOT m.set_option
      ))
    )
    OR has_database_privilege(login.oid, current_database(), 'CREATE')
    -- TEMP inherited from PUBLIC is a database default. Reject named TEMP
    -- grants to the runtime and TEMP grant authority.
    OR has_database_privilege(login.oid, current_database(), 'TEMPORARY WITH GRANT OPTION')
    OR EXISTS (
      SELECT 1 FROM pg_database d CROSS JOIN LATERAL aclexplode(d.datacl) a
      WHERE d.datname = current_database() AND a.grantee = login.oid
        AND a.privilege_type = 'TEMPORARY'
    )
    OR EXISTS (SELECT 1 FROM pg_namespace WHERE has_schema_privilege(login.oid, oid, 'CREATE'))
    OR EXISTS (
      SELECT 1 FROM pg_shdepend d
      WHERE d.refclassid = 'pg_authid'::regclass AND d.refobjid = login.oid
        AND d.deptype = 'o' AND (d.dbid = 0 OR d.dbid = (SELECT oid FROM pg_database WHERE datname=current_database()))
    )
  THEN RAISE EXCEPTION 'Unexpected privileges on runtime login';
  END IF;
  IF (SELECT count(*) FROM public.schema_migrations) <> 16
    OR (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r') <> 24
    OR (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'schema_migrations'
         AND c.relrowsecurity) <> 23
    OR EXISTS (SELECT 1 FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid
               JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public')
    OR EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      JOIN pg_roles r ON r.rolname IN ('anon','authenticated',login.rolname)
      WHERE n.nspname='public' AND c.relkind='r'
        AND (has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
          OR has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))
    )
    OR EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      CROSS JOIN LATERAL aclexplode(c.relacl) a
      WHERE n.nspname='public' AND c.relkind='r' AND a.grantee=0
    )
  THEN RAISE EXCEPTION 'Unexpected migrated catalog or existing policies/ACLs';
  END IF;
END $install$;
-- Keep role creation deterministic even if the operator has a custom default.
SET LOCAL createrole_self_grant = '';
GRANT USAGE ON SCHEMA public TO :"runtime_role";
\endif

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
GRANT SELECT ON public.courier_bookings TO :"runtime_role";
GRANT SELECT (key, booking_id, actor, request_hash)
  ON public.courier_booking_commands TO :"runtime_role";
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
  USING (key::text = current_setting('gram_bazaar.courier_command', true)
    AND order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''));
CREATE POLICY runtime_courier_commands_insert ON public.courier_booking_commands
  FOR INSERT TO :"runtime_role"
  WITH CHECK (key::text = current_setting('gram_bazaar.courier_command', true)
    AND order_id = NULLIF(current_setting('gram_bazaar.courier_order', true), ''));

-- This role can read only the globally unique command key. It cannot inherit
-- application privileges or bypass RLS, and the app cannot assume this role.
CREATE ROLE gram_courier_collision_reader NOLOGIN NOINHERIT NOSUPERUSER
  NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO gram_courier_collision_reader;
GRANT SELECT (key) ON public.courier_booking_commands TO gram_courier_collision_reader;
CREATE POLICY runtime_courier_command_collision ON public.courier_booking_commands
  FOR SELECT TO gram_courier_collision_reader
  USING (key::text = current_setting('gram_bazaar.courier_command', true));

CREATE SCHEMA gram_runtime_private;
REVOKE ALL ON SCHEMA gram_runtime_private FROM PUBLIC;
SELECT DISTINCT format('REVOKE ALL ON SCHEMA gram_runtime_private FROM %I', r.rolname)
FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
JOIN pg_roles r ON r.oid=a.grantee
WHERE n.nspname='gram_runtime_private' AND a.grantee<>n.nspowner
\gexec
GRANT USAGE ON SCHEMA gram_runtime_private TO :"runtime_role";
CREATE VIEW gram_runtime_private.courier_command_collision
  WITH (security_barrier = true) AS
SELECT CASE WHEN NULLIF(current_setting('gram_bazaar.courier_order', true), '') IS NOT NULL
                 AND NULLIF(current_setting('gram_bazaar.courier_command', true), '') IS NOT NULL
       THEN EXISTS (
         SELECT 1 FROM public.courier_booking_commands
         WHERE key = NULLIF(current_setting('gram_bazaar.courier_command', true), '')::uuid
       ) END AS occupied;
REVOKE ALL ON gram_runtime_private.courier_command_collision FROM PUBLIC;
SELECT DISTINCT format('REVOKE ALL ON gram_runtime_private.courier_command_collision FROM %I', r.rolname)
FROM pg_class c
CROSS JOIN LATERAL aclexplode(c.relacl) a
JOIN pg_roles r ON r.oid = a.grantee
WHERE c.oid = 'gram_runtime_private.courier_command_collision'::regclass AND a.grantee <> c.relowner
\gexec
GRANT CREATE ON SCHEMA gram_runtime_private TO gram_courier_collision_reader;
\if :install_business_access
-- A PostgreSQL 17 CREATEROLE operator has ADMIN on a newly created role.
-- Borrow SET and owner privileges for the transfer and final view ACLs.
GRANT gram_courier_collision_reader TO CURRENT_USER WITH SET TRUE, INHERIT TRUE GRANTED BY CURRENT_USER;
\endif
ALTER VIEW gram_runtime_private.courier_command_collision OWNER TO gram_courier_collision_reader;
REVOKE CREATE ON SCHEMA gram_runtime_private FROM gram_courier_collision_reader;
GRANT SELECT ON gram_runtime_private.courier_command_collision TO :"runtime_role";
\if :install_business_access
REVOKE gram_courier_collision_reader FROM CURRENT_USER GRANTED BY CURRENT_USER;
\endif

\if :install_business_access
\ir runtime-business-access.sql
\endif

COMMIT;
