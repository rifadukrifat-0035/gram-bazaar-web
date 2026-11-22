# Staging Connection Security

Date: 2026-11-09 (Asia/Dhaka)

## Scope

This document covers source-level database connection security for protected staging. No Vercel or Supabase resource was created, no persistent database was contacted, and no live credential was entered.

## Runtime architecture

The planned protected staging path is a Node.js serverless runtime using the provider-approved PostgreSQL transaction pooler. The application creates exactly one cached `pg.Pool` per warm worker through `globalThis`; it never creates a pool per HTTP request.

For `DATABASE_RUNTIME_MODE=serverless-transaction-pooler` the application enforces `DATABASE_POOL_MAX=1`. Local development retains the previous bounded default where the production serverless contract is not active.

Timeouts are bounded before connection:
- connect: 5 seconds default, maximum 10 seconds in production;
- query: 10 seconds default, maximum 30 seconds in production;
- serverless idle: 10 seconds default, maximum 60 seconds in production.

Transactions use BEGIN, COMMIT, ROLLBACK on failure and client release in `finally`. The pool discards failed idle clients. When `APP_LOG_EVENTS=true`, the handler emits only a fixed event name, without driver details.

## TLS

Production still requires `sslmode=verify-full` in `DATABASE_URL`. In addition, source now requires `DATABASE_CA_CERT` and builds explicit Node `pg` TLS options:

- approved CA PEM;
- `rejectUnauthorized: true`;
- `servername` equal to the parsed database URL hostname;
- minimum TLS version 1.2.

Runtime URLs may not inject `sslrootcert`, client certificate/key paths, query timeout overrides, identity overrides, or other unapproved connection parameters.

`NODE_TLS_REJECT_UNAUTHORIZED=0` remains prohibited.

CI generates a temporary synthetic CA and localhost server certificate. It proves the trusted/expected hostname succeeds, a hostname mismatch fails, and an untrusted signing CA fails. A separate unit assertion proves the exact TLS object passed to `pg.Pool`.

Actual Supabase-hosted certificate behavior remains an external cloud gate until an owner-authorized non-production connection is available.

## Runtime identity

`DATABASE_URL` is request-runtime only. The application startup explicitly refuses to run when `MIGRATION_DATABASE_URL` or `BACKUP_DATABASE_URL` is present, preventing operator credentials from being accidentally exposed to request handlers.

The target runtime role must be:
- LOGIN only where the platform requires it;
- NOSUPERUSER;
- NOCREATEDB;
- NOCREATEROLE;
- NOREPLICATION;
- granted only schema USAGE, required table DML, sequences, and explicitly approved functions;
- subject to applicable RLS policies.

The disposable PostgreSQL verification proves a runtime role cannot perform DDL and is restricted by an RLS policy.

## Migration / recovery identity

Migration and recovery use a separate operator-controlled connection. They are not bundled into browser code or the application runtime.

Use the [reviewed W02 operator procedure](STEP_3_2D15_GAP_REGISTER.md#w02-runtime-grant-and-rls-matrix)
and [scoped provisioning SQL](../scripts/runtime-compatibility.sql) after the
isolated project's migrations are applied. Supply the owner-approved operator
and runtime role names, and use `install_business_access=true` for the full
application policy matrix. That script and its [business SQL](../scripts/runtime-business-access.sql)
pair column grants with RLS policies. Blanket public-schema grants are
incompatible with the application contract. Verify the provisioned role
against the exact synthetic target after separate authorization.

## Operator connection rules

- Runtime: provider-approved serverless transaction-pooler URL.
- Migration: direct/approved operator connection, invoked manually.
- Backup/restore: direct/approved operator connection, invoked manually.
- Never reuse the runtime password for migration/recovery.
- Keep operator URLs out of all hosting environment variables.
- Never run automatic persistent migrations during app startup.
