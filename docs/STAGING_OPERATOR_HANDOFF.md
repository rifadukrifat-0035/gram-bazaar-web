# Staging Operator Handoff

Date: 2026-11-09 (Asia/Dhaka)

## Source contract

See the [current Netlify Free trial decision](W05_NETLIFY_FREE_TRIAL.md) for provider selection, private access and runtime acceptance.

Protected staging source expects:
- exact HTTPS `SITE_URL`;
- explicit HTTPS `ALLOWED_ORIGINS`;
- runtime-only `DATABASE_URL` with `sslmode=verify-full`;
- `DATABASE_RUNTIME_MODE=serverless-transaction-pooler`;
- `DATABASE_POOL_MAX=1`;
- approved `DATABASE_CA_CERT`;
- production MFA key material.

Use `.env.staging.example` only as a names/template reference. It intentionally contains unusable placeholders.

## Before any cloud provisioning

Owner-controlled actions still required:
1. authorize creation of dedicated synthetic staging and Supabase resources;
2. choose the exact staging hostname;
3. create a custom least-privilege runtime role;
4. create/control the separate migration/recovery identity;
5. obtain the approved CA chain for the actual database endpoint;
6. configure private production and preview visibility on the selected provider;
7. keep the database synthetic/demo-data only;
8. verify robots/noindex, CSP, HSTS, host/origin behavior and secret redaction on the real deployment.

## Migration procedure

Do not run migrations from application request handlers or startup.

Operator procedure after separate authorization:
1. open an approved operator shell/job that is not the app runtime;
2. set only the migration connection for that operator session;
3. verify target project/environment and migration checksums;
4. run migrations 001–016 without rewriting them;
5. verify resulting ownership, runtime grants and RLS;
6. remove the operator connection from the session;
7. run runtime readiness using only the least-privilege runtime URL.

## Backup / recovery

Backup and restore remain operator-only. The existing disposable CI proves repository compatibility and real `pg_dump`/`pg_restore` mechanics, not Supabase backup policy or real recovery readiness.

## Explicit stop line

Do not:
- create or change hosting or Supabase resources without owner approval;
- connect this branch to a persistent database;
- rotate or enter live credentials in repository files;
- merge to `main`;
- deploy production;
- enable live courier/payment/email/SMS providers.

Actual protected staging evidence remains pending until those separately authorized steps occur.
