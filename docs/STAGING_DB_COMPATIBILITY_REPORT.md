# Staging DB Compatibility Report

Date: 2026-11-09 (Asia/Dhaka)

## Baseline

Readiness baseline:
- branch: `feat/r7h-owner-readiness-20261109`
- SHA: `874029dd756b36fe3d07d7599606beb5fe11fd86`
- accepted R7H source remains `63cbd0f116f4c893bd86bfbcda5aa72a3cf38a5a`.

This milestone uses isolated branch `feat/r7h-staging-db-compatibility-20261109`. Historical branches and migrations 001–016 are preserved.

## Original findings

1. `lib/db.ts` used `pg.Pool({ max: 5 })` for every PostgreSQL deployment shape.
2. Production required `sslmode=verify-full`, but the runtime did not explicitly supply an approved CA to `pg`.
3. Runtime and migration/recovery connections had no source-enforced separation contract.
4. No staging env template documented the safe serverless/TLS contract.
5. CI did not contain focused synthetic TLS or least-privilege role probes.

## Modified source

- `lib/db-connection.ts` — bounded pool/TLS construction plus live role privilege/ownership verification.
- `lib/db.ts` — uses the shared runtime pool configuration.
- `lib/startup-config.ts` — fail-closed runtime mode, CA and operator-credential separation.
- `tests/staging-compatibility.test.ts` — negative/adversarial source tests.
- `scripts/verify-staging-tls.mjs` — synthetic CA/hostname verification.
- `scripts/verify-staging-roles-postgres.mjs` — disposable runtime/migrator/RLS/DDL restrictions.
- `tests/r6-startup.test.ts` — regression contract updated for required staging DB safety.
- `.github/workflows/r6-verification.yml` — focused staging checks added.
- `.env.staging.example` — sanitized variable template.
- staging security/operator/report documentation.

## Pooling design

The runtime caches one pool per warm worker. Serverless transaction-pooler mode enforces application pool max 1 and bounded connect/query/idle timeouts. Long-lived deployments retain a separately bounded mode rather than inheriting the serverless value blindly.

## TLS design

Production requires both `sslmode=verify-full` and an operator-supplied CA PEM. The `pg.Pool` options explicitly set CA trust, `rejectUnauthorized: true`, the expected hostname as `servername`, and TLS >=1.2. URL-based trust/key overrides are rejected.

## Runtime versus migration identity

Request runtime accepts only `DATABASE_URL`. Presence of `MIGRATION_DATABASE_URL` or `BACKUP_DATABASE_URL` causes production startup refusal. On the first real production pool connection the application also queries PostgreSQL role flags and database/public-schema ownership and fails closed for a privileged or owner runtime identity. Disposable PostgreSQL tests exercise a NOSUPERUSER/NOCREATEDB/NOCREATEROLE runtime role, DDL denial, RLS denial and a separate object-owning migrator role.

## Configuration validation

Existing SITE_URL/origin, MFA, public-secret, owner-preview, E2E-isolation and TLS-disable guards remain. The permanent robots route continues to disallow indexing. Live provider adapters remain disabled by existing source boundaries.

## Verification evidence

Accepted source checkpoint:
- SHA: `850a3fed9e4be2b109af6e520a024d6d83a0baad`
- Actions run: `42640035177`
- quality: SUCCESS
- disposable-postgres: SUCCESS

Fresh exact-source evidence:
- focused R7/R7H: 45/45;
- staging compatibility unit tests: 8/8;
- synthetic TLS CA/hostname/untrusted-CA probe: PASS;
- full Unit/API: 277/277;
- TypeScript: PASS;
- ESLint: PASS;
- isolated production build: PASS;
- production dependency audit: 0 vulnerabilities;
- built startup refusal + valid no-DB liveness positive control: PASS;
- private owner-preview/Axe lifecycle: 1/1;
- privileged MFA browser: 1/1;
- focused login/registration/checkout/admin: 16/16;
- R7D tracking: 4/4;
- R7G interaction: 8/8;
- full desktop: 87 passed / 3 intentional skips;
- full mobile: 87 passed / 3 intentional skips;
- disposable PostgreSQL migration/ledger/real pg_dump+pg_restore: PASS;
- R7B commerce/review concurrency: PASS;
- disposable least-privilege runtime/migrator, RLS and DDL denial: PASS.

No real Supabase or Vercel connection is claimed.

## Remaining external gates

- actual Supabase pooler endpoint compatibility;
- actual Supabase certificate chain/hostname verification;
- creation and direct inspection of real staging roles/grants/RLS;
- real protected staging access control;
- real reverse-proxy/host/HSTS behavior;
- real secret storage and log redaction;
- real backup policy/restore evidence;
- manual device/screen-reader acceptance.

## Classification

**STAGING SOURCE COMPATIBILITY VERIFIED** — source implementation, disposable PostgreSQL/TLS tests and exact-source CI passed. Real Supabase/Vercel provisioning and hosted validation remain pending. No cloud resource has been created.
