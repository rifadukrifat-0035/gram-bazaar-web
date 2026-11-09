# Staging Operator Handoff

Date: 2026-11-09 (Asia/Dhaka)

## Current state

This branch performs source-level staging compatibility work only. It does not authorize or perform:
- Vercel project creation;
- Supabase project creation;
- real database connection;
- real role/grant changes;
- persistent migration;
- DNS/network changes;
- secret entry/rotation;
- provider activation;
- merge to `main`;
- external deployment.

## Required staging inputs

Before a future authorized protected staging provision, the owner/operator must provide or approve, through protected provider settings rather than Git:

- exact protected HTTPS staging origin;
- approved Supabase non-production project;
- transaction-pooler runtime endpoint;
- approved Supabase CA certificate;
- custom runtime LOGIN credential;
- separate migration/operator credential/path;
- MFA encryption key ownership/rotation process;
- staging access-control method;
- synthetic data policy.

Use `.env.staging.example` only as a names/shape reference.

## Safe database setup order

1. Create/select a **non-production** database project only after explicit authorization.
2. Verify provider PostgreSQL version/extensions needed by migrations.
3. Obtain the direct/session operator connection and provider CA through the provider control plane.
4. Apply migrations using the existing migration tooling only after a separately authorized migration action.
5. Verify migration ledger/checksums.
6. Run `scripts/staging-runtime-role.sql` with the operator identity.
7. Create a separate runtime LOGIN with no elevated attributes.
8. Grant membership in `gram_bazaar_runtime`.
9. Verify runtime business-table DML + RLS behavior, DDL denial, and zero access to `schema_migrations`.
10. Configure application runtime to use the transaction pooler, `DATABASE_RUNTIME_MODE=serverless`, pool max 1 and the approved CA.
11. Do **not** provide `MIGRATION_DATABASE_URL` to the application deployment.
12. Keep live courier/payment/email/SMS integrations disabled.
13. Keep search indexing disabled.
14. Run staging smoke/security/accessibility checks.
15. Record exact deployment SHA and evidence.

## Runtime configuration checklist

Required:
- `NODE_ENV=production`
- `SITE_URL=<exact protected https origin>`
- `ALLOWED_ORIGINS=<approved exact origins>`
- `DATABASE_URL=<runtime pooler URL with sslmode=verify-full>`
- `DATABASE_RUNTIME_MODE=serverless`
- `DATABASE_POOL_MAX=1`
- `DATABASE_CA_CERT=<approved provider CA PEM>`
- `MFA_ENCRYPTION_KEY=<protected 32-byte hex key>`

Optional, controlled:
- bounded DB timeout variables;
- temporary previous MFA key during an approved rotation;
- owner-issued MFA enrollment code.

Forbidden in request-serving staging:
- `MIGRATION_DATABASE_URL`
- `ALLOW_LOCAL_DB=true`
- `OWNER_PREVIEW=true`
- `E2E_ISOLATED=true`
- `R6_MFA_BROWSER_TEST=true`
- `NODE_TLS_REJECT_UNAUTHORIZED=0`
- real production customer data.

## Staging validation checklist

After a future authorized deployment:
- deployment is authentication-protected;
- unauthenticated public access is denied;
- HTTPS only;
- correct CSP/security headers;
- exact origin mutations work and unapproved origins fail;
- `/api/health` and `/api/ready` behave as designed;
- DB TLS chain + hostname verification succeeds with provider CA;
- runtime role cannot DDL;
- RLS/grants are verified;
- MFA enrollment/login/recovery works;
- synthetic checkout works;
- order review and inventory concurrency remain correct;
- courier automatic booking remains disabled;
- owner-preview assumptions are not used as production bypasses;
- robots/meta remain noindex;
- logs contain no secrets/PII;
- rollback to previous exact SHA is tested.

## Backup/recovery note

Serverless runtime credentials are not backup credentials.

Use the separately controlled migration/recovery path for `pg_dump`/restore. The disposable CI backup/restore evidence is engineering evidence only and does not prove a real Supabase backup exists.

## Source verification status before cloud provisioning

Accepted source checkpoint `995068bc0a99a390024b806f5dd93028d3a62407` passed GitHub Actions run `42622530722` with both jobs successful.

Evidence includes:
- focused staging/R7 safety: 54/54;
- Unit/API: 278/278;
- owner preview/Axe: 1/1;
- privileged MFA browser: 1/1;
- login/registration/checkout/admin: 16/16;
- tracking: 4/4;
- R7G interaction: 8/8;
- desktop: 87 passed / 3 intentional skips;
- mobile: 87 passed / 3 intentional skips;
- native migration/backup/restore/concurrency;
- runtime role DML/RLS + DDL and migration-ledger denial;
- certificate-backed TLS hostname/trust rejection;
- dependency/secret scans and production audit 0 vulnerabilities.

Cloud provisioning remains a separate owner-authorized Gate C action. Documentation-only publication after this checkpoint must also retain green CI before handoff closure.

## Owner-controlled next step

If source compatibility is verified, the next permissible action is **authorization to create a protected, synthetic-only staging environment**. That authorization is distinct from production release authorization.
