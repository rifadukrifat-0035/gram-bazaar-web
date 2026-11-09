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
- `app/editorial.css` (accessibility defect found by final independent full-suite review)

Operator-controlled database templates/verifiers:
- `scripts/staging-runtime-role.sql`
- `scripts/verify-staging-postgres.ts`
- `scripts/verify-staging-tls.ts`
- `scripts/verify-staging-postgres.mjs`

Tests/CI:
- `tests/staging-db-compatibility.test.ts`
- `tests/r6-startup.test.ts`
- `tests/r6-runtime-parity.test.ts`
- `tests/e2e/r7a-loading-recovery.spec.ts`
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
- required business-table DML success through capability-scoped RLS policy;
- runtime CREATE TABLE denial;
- runtime ALTER TABLE denial;
- runtime SELECT/INSERT/DELETE denial on the operator-owned `schema_migrations` ledger;
- non-capability role RLS filtering;
- runtime role not owning application tables;
- real TLS hostname mismatch rejection;
- real untrusted CA rejection.

### Independent least-privilege review finding

A later independent review found that the first runtime-role template used `GRANT ... ON ALL TABLES`, which unintentionally included the migration ledger. CI was green because the existing role harness tested DDL denial but not ledger DML. The template now explicitly revokes every privilege on `schema_migrations` from the runtime capability role, and the native PostgreSQL harness proves SELECT, INSERT and DELETE are denied with PostgreSQL privilege errors. No historical migration file was changed.

The repository's request-serving DB abstraction accepts SQL text + values rather than named node-postgres query definitions, and source search found no `pool.query({ ... name: ... })` runtime use. This is compatible with Supabase shared transaction-pooler guidance, which requires node-postgres callers to omit named prepared statements.

## Verification evidence

Accepted source checkpoint:
- SHA: `995068bc0a99a390024b806f5dd93028d3a62407`
- GitHub Actions run: `42622530722`
- `quality`: SUCCESS
- `disposable-postgres`: SUCCESS

Fresh exact-source evidence:
- focused staging/R7 safety suite: **54/54 passed**;
- full Unit/API: **278/278 passed**;
- TypeScript, ESLint and production build: PASS;
- production dependency audit: **0 vulnerabilities**;
- secret scan and pinned security-floor checks: PASS;
- startup refusal and synthetic positive-control readiness behavior: PASS;
- owner-preview/Axe lifecycle: **1/1 passed**;
- privileged MFA browser: **1/1 passed**;
- login/registration/checkout/admin: **16/16 passed**;
- R7D tracking: **4/4 passed**;
- R7G interaction: **8/8 passed**;
- full desktop: **87 passed / 3 intentional skips**;
- full mobile: **87 passed / 3 intentional skips**;
- native PostgreSQL migration/ledger/concurrency/backup-restore: PASS;
- R7B/R7C native PostgreSQL concurrency/recovery: PASS;
- staging runtime role/RLS/DDL/ledger-denial harness: PASS;
- certificate-backed PostgreSQL TLS harness: trusted CA + matching hostname succeeds; hostname mismatch and untrusted CA reject;
- production JS remains the accepted R7G delta: **+1,467 gzip bytes / +0.443%**, 12 chunks unchanged.

Owner-review artifact for the accepted source checkpoint:
- ID: `13677291483`
- Name: `r7h-owner-review-995068bc0a99a390024b806f5dd93028d3a62407`
- Digest: `sha256:413a19258f0897430b48cbb251f41a37d37948264b6f4ee884e4178b82700a1a`
- Size: 13,732,660 bytes
- Source SHA: `995068bc0a99a390024b806f5dd93028d3a62407`

Independent full-suite review found two real Axe contrast defects during this milestone: first the product-gallery provenance label, then the Bengali product-detail gallery caption. Both were fixed with the stronger existing `--color-ink` token; no Axe rule was disabled or excluded. The final accepted source run passed both desktop and mobile accessibility coverage.

Independent least-privilege review also found that the first runtime-role grant unintentionally included `schema_migrations`. The runtime capability now has zero ledger privilege, and native PostgreSQL tests prove SELECT/INSERT/DELETE denial.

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

**STAGING SOURCE COMPATIBILITY VERIFIED** for the accepted source checkpoint above. Serverless pooling, explicit CA-backed TLS, runtime/operator separation, least-privilege role boundaries, staging validation and full isolated regression evidence are green. Real Vercel/Supabase provisioning, provider-issued certificate verification and live infrastructure evidence remain external Gate C work and are not claimed.
