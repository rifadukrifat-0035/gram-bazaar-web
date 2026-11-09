-- Gram Bazaar runtime-role bootstrap template.
-- OPERATOR-CONTROLLED ONLY. Never run from application startup/request code.
-- Run only after migrations 001-016 (or later reviewed migrations) are applied.
-- This script creates a NOLOGIN capability role; the real LOGIN role and its
-- password are created separately by an authorized operator.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM schema_migrations
    WHERE filename='016_product_package_metadata.sql'
  ) THEN
    RAISE EXCEPTION 'Runtime role bootstrap requires verified migrations through 016';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='gram_bazaar_runtime') THEN
    CREATE ROLE gram_bazaar_runtime
      NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname='gram_bazaar_runtime'
      AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls OR rolcanlogin)
  ) THEN
    RAISE EXCEPTION 'gram_bazaar_runtime has unsafe role attributes';
  END IF;
END
$$;

REVOKE ALL ON SCHEMA public FROM gram_bazaar_runtime;
GRANT USAGE ON SCHEMA public TO gram_bazaar_runtime;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM gram_bazaar_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
  TO gram_bazaar_runtime;

-- The application never owns or applies the migration ledger in hosted
-- runtime. Keep it operator-only even though business-table DML is granted.
REVOKE ALL ON TABLE schema_migrations FROM gram_bazaar_runtime;

REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM gram_bazaar_runtime;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public
  TO gram_bazaar_runtime;

-- No CREATE on schema, no DDL ownership, no database ownership and no
-- BYPASSRLS. RLS remains active. Because authorization is implemented in the
-- server application rather than direct end-user SQL sessions, this policy
-- admits only members of the dedicated server capability role. PUBLIC, anon
-- and authenticated remain ungranted.
DO $$
DECLARE
  item record;
BEGIN
  FOR item IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policy p
      JOIN pg_class pc ON pc.oid=p.polrelid
      JOIN pg_namespace pn ON pn.oid=pc.relnamespace
      WHERE pn.nspname='public'
        AND pc.relname=item.relname
        AND p.polname='gram_bazaar_runtime_server'
    ) THEN
      EXECUTE format(
        'CREATE POLICY gram_bazaar_runtime_server ON public.%I TO gram_bazaar_runtime USING (true) WITH CHECK (true)',
        item.relname
      );
    END IF;
  END LOOP;
END
$$;

COMMIT;
