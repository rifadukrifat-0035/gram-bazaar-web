# Staging DB Compatibility Report

Date: 2026-11-09 (Asia/Dhaka)

## Baseline

- Engineering release candidate: `feat/r7h-final-engineering-audit-20261109`
- R7H SHA: `63cbd0f116f4c893bd86bfbcda5aa72a3cf38a5a`
- Readiness branch: `feat/r7h-owner-readiness-20261109`
- Readiness SHA: `874029dd756b36fe3d07d7599606beb5fe11fd86`
- Staging compatibility branch: `feat/staging-db-compatibility-20261109`
- No external Vercel/Supabase resource was created or changed.
- Migrations 001–016 remain unchanged.

## Original findings

The readiness assessment identified five source-level blockers:

1. `lib/db.ts` hard-coded `pg.Pool({ max: 5 })`, which can multiply connections across warm serverless instances.
2. Production required `sslmode=verify-full`, but the Node `pg` client was not explicitly supplied the approved CA certificate.
3. Runtime and migration/recovery connection paths were not explicitly separated.
4. Existing RLS enabled tables did not provide a path for a non-owner, `NOBYPASSRLS` application runtime role.
5. There was no sanitized staging configuration template or focused staging compatibility regression suite.

## Modified files

Source/security:
- `lib/db-runtime-config.ts`
- `lib/db.ts`
- `lib/startup-config.ts`

Operator-controlled database templates/verifiers:
- `scripts/staging-runtime-role.sql`
- `scripts/verify-staging-postgres.ts`
- `scripts/verify-staging-tls.ts`
- `scripts/verify-staging-postgres.mjs`

Tests/CI:
- `tests/staging-db-compatibility.test.ts`
- `tests/r6-startup.test.ts`
- `tests/r6-runtime-parity.test.ts`
- `scripts/verify-r6-startup.mjs`
- `.github/workflows/r6-verification.yml`

Configuration/documentation:
- `.env.staging.example`
- `.gitignore`
- this report and companion staging documents.

## Serverless pooling design

`DATABASE_RUNTIME_MODE` is explicit in production.

- `serverless`: defaults to and hard-caps application-side pool size at **1** connection per warm instance.
- `persistent`: remains separately bounded and may use a larger pool; it is not silently forced to the serverless limit.
- local/test mode remains compatible with the previous persistent default.
- connection, query and idle timeouts are bounded through validated integer settings.
- the module-global `globalThis.gramDB` promise remains the single pool per warm application instance; no HTTP handler creates a pool per request.
- existing transaction code retains BEGIN/COMMIT/ROLLBACK/finally-release semantics.

Current Supabase serverless guidance recommends the shared transaction pooler for short-lived serverless connections and warns that library-side pool defaults multiply across warm instances; it recommends raising above one only with evidence of per-instance queuing.

Official references:
- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/database/connecting-to-postgres/serverless-drivers
- https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits

## TLS certificate design

Production runtime now requires:
- exactly one `sslmode=verify-full` marker in the operator-supplied `DATABASE_URL`;
- a parseable CA certificate in `DATABASE_CA_CERT`;
- no `sslrootcert`, `sslcert` or `sslkey` URL override;
- no `NODE_TLS_REJECT_UNAUTHORIZED=0`;
- explicit `pg` SSL options with the approved CA, `rejectUnauthorized: true`, and the URL hostname as `servername`.

Important `node-postgres` behavior: when SSL options such as `sslmode` remain in the connection string, they can replace an explicit `ssl` object. The application therefore validates `verify-full`, removes only that marker from the URL passed to `pg`, and supplies the verified CA-backed TLS object directly.

The native offline PostgreSQL TLS harness generates a temporary self-signed CA/server certificate inside a network-disabled container and proves:
- correct CA + matching hostname succeeds;
- matching CA + wrong hostname is rejected;
- untrusted CA is rejected.

Official references:
- https://node-postgres.com/features/ssl
- https://supabase.com/docs/guides/platform/ssl-enforcement

Real Supabase certificate behavior is still an external Gate C item and is not claimed by this test.

## Runtime versus migration identity

### Runtime

The repository now contains `scripts/staging-runtime-role.sql`, an operator-controlled template that:
- creates a NOLOGIN capability role `gram_bazaar_runtime`;
- requires migrations through 016 to be recorded;
- enforces NOSUPERUSER, NOCREATEDB, NOCREATEROLE and NOBYPASSRLS;
- grants schema USAGE and required table DML/sequence privileges;
- creates RLS policies scoped specifically to that capability role;
- grants no schema CREATE or object ownership;
- is never invoked by application startup/request code.

A separate protected LOGIN role is created by the authorized database operator and granted membership in `gram_bazaar_runtime`.

### Migration/recovery

Migration, `pg_dump` and restore remain operator-only. Application production startup refuses `MIGRATION_DATABASE_URL` so an operator credential cannot be accidentally injected into request-serving workers.

The operator path must use a separately authorized direct/session connection appropriate to the provider. No migration or role template was run against real Supabase.

## Configuration validation

Production startup now additionally refuses:
- missing/invalid `DATABASE_RUNTIME_MODE`;
- serverless pool size above one;
- malformed/missing/non-CA `DATABASE_CA_CERT`;
- TLS URL overrides that would replace explicit `pg` verification settings;
- a migration/recovery URL present in the application runtime;
- inherited privileged database identities already rejected by R7H.

`.env.staging.example` documents names and harmless placeholders only. It does not contain a real credential, private key, provider token or deployable URL.

Existing protections remain:
- exact HTTPS `SITE_URL`;
- explicit `ALLOWED_ORIGINS`;
- production MFA keys;
- no owner-preview/E2E/local DB bypass;
- CSP/HSTS/origin guards;
- robots/meta noindex;
- live provider integrations disabled.

## Negative/adversarial evidence

Focused source tests cover:
- excessive serverless pool limits;
- persistent/serverless pool separation;
- invalid/missing CA;
- SSL URL override attempts;
- weaker `sslmode`;
- runtime/migration connection collapse;
- privileged runtime DB identities;
- failed transaction rollback and client release;
- refused bounded connection.

Native PostgreSQL verification covers:
- NOBYPASSRLS runtime role attributes;
- required DML success through capability-scoped RLS policy;
- runtime CREATE TABLE denial;
- runtime ALTER TABLE denial;
- non-capability role RLS filtering;
- runtime role not owning application tables;
- real TLS hostname mismatch rejection;
- real untrusted CA rejection.

## Verification evidence

Exact test counts and exact-HEAD GitHub Actions evidence are populated after the final branch tip completes CI.

## Remaining external validation

Still pending and intentionally not claimed:
- actual Vercel Node/serverless behavior;
- actual Supabase transaction-pooler endpoint;
- actual Supabase CA certificate;
- real custom role creation/grants;
- real RLS/grant verification;
- real migration/direct connection;
- real backup/restore;
- protected staging access control;
- real secret custody;
- external monitoring and rollback.

## Classification

Source implementation is designed for **STAGING SOURCE COMPATIBILITY VERIFIED** once final exact-HEAD CI and the native PostgreSQL/TLS harness are green. Until then the final classification remains pending.
