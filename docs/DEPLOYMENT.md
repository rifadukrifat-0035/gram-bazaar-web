# Deployment preparation — do not launch yet

The application has not been publicly or privately deployed. The brief forbids a public launch without owner approval. No hosting subscription or GitHub repository was created.

## Configuration

- Node.js 22+ and a stable supported PostgreSQL service.
- `DATABASE_URL`: secret PostgreSQL connection string using an approved least-privilege runtime role and certificate-verified TLS. `npm run setup` now refuses all PostgreSQL connections and production mode; it is never a production migration/owner workflow. Require a separately reviewed migration-only procedure, restorable backup and explicit owner approval; see `R6C_MIGRATION_SAFETY.md`.
- `SITE_URL`: final canonical HTTPS origin once chosen.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`: local demo setup only. Do not provision a real owner through the seeding command. Secure production owner/MFA onboarding remains blocked pending approval.
- `DATA_DIR`: local PGlite location only. Never use it across processes.
- `ALLOW_LOCAL_DB=true`: prohibited in production. Use development mode or the marker-owned disposable E2E harness.
- HTTPS must terminate at a trusted proxy. The browser-origin comparison requires the app's request URL to reflect the public origin. Verify proxy configuration before opening access.

Run `npm ci`, all tests, `npm run lint`, `npm run typecheck`, `npm run build`, then `npm start`. Containerization of the application is optional; Compose currently provisions only a local PostgreSQL service. Synthetic PostgreSQL integration, concurrency and dump/restore checks pass locally; the actual provider role, TLS, pooling, RLS, storage restore and recovery objectives remain unverified. No current commercial hosting recommendation or free-tier guarantee is made.

## Release gate

Resolve every blocking item in PROGRESS.md. Replace demo data and artwork. Confirm business identity, product varieties/prices/weights, real delivery zones/hubs, perishability constraints, content and policies. Configure maintained production authentication and recovery. Run desktop/mobile E2E and accessibility/security/performance testing. Configure approved courier/payment/notification contracts only after official credentials and test environments are available. Never place provider secrets in source, images, client bundles or ordinary chat.

## Recovery and retention

For PostgreSQL, schedule encrypted `pg_dump` backups, retain copies outside the application host and test restoration into a separate database. Back up media because raster uploads are in the database. Restrict database access to the app and operators. Record restore point and verify order/payment/stock consistency before reopening traffic.

For local development, stop the app before copying the entire `.data/` directory. Do not include development databases in source archives. There is no automated production backup job in this release.

Define legally appropriate customer/order retention with the owner before launch. Sessions and rate-limit records require scheduled expiry cleanup; event retention should be limited (proposed: 90 days) after approval. No irreversible automated customer-data deletion is configured.

## GitHub and review

The connected private source repository is `rifadukrifat-0035/gram-bazaar-web`. Draft PR #12 remains unmerged on `feat/r6-work-completion`. Recovered R6A changes are reviewed separately on `feat/r6-reconciliation-20261107`; see `R6_WORKSPACE_RECONCILIATION.md`. No existing branch is overwritten and main is unchanged. CI evidence must identify its exact source SHA; API access failures are not passing checks.

Request-scoped nonces now protect dynamically rendered HTML. Real HTTPS/proxy/CDN header precedence, caches and load capacity still require a separately approved staging smoke test. Do not enable public indexing or providers during that check.

### R6 finalization boundary

Root Next production API/DB entries enforce the same strict startup contract as
`next start`, including warmed/serverless-style workers. Missing/malformed MFA
keys or unsafe TLS/origin/role configuration block service rather than silently
allowing guest endpoints. Hosting probes and a genuinely protected synthetic
preview still require provider verification and explicit target authorization.
Local `npm run preview:owner` is development-only, loopback-only and disposable;
it must never be used as a public/serverless production database override.
See `R6_FINAL_SIGNOFF_REPORT.md` and `R6_OWNER_PREVIEW_GUIDE.md` for fresh evidence
and unresolved owner/provider gates. No deployment is authorized by these docs.
