# Deployment preparation — do not launch yet

The application has not been publicly or privately deployed. The brief forbids a public launch without owner approval. No hosting subscription or GitHub repository was created.

## Configuration

- Node.js 22+ and a stable supported PostgreSQL service.
- `DATABASE_URL`: secret PostgreSQL connection string. Apply the initial migration with `npm run setup` in an isolated controlled process. Do not seed the demonstration catalogue into a live business database without replacing it before opening access.
- `SITE_URL`: final canonical HTTPS origin once chosen.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`: setup-time secrets only; remove from runtime after owner setup.
- `DATA_DIR`: local PGlite location only. Never use it across processes.
- `ALLOW_LOCAL_DB=true`: explicit development production-build testing override only.
- HTTPS must terminate at a trusted proxy. The browser-origin comparison requires the app's request URL to reflect the public origin. Verify proxy configuration before opening access.

Run `npm ci`, all tests, `npm run lint`, `npm run typecheck`, `npm run build`, then `npm start`. Containerization of the application is optional; Compose currently provisions only a local PostgreSQL service. The direct PostgreSQL branch requires integration and concurrent-load tests before launch. No current commercial hosting recommendation or free-tier guarantee is made.

## Release gate

Resolve every blocking item in PROGRESS.md. Replace demo data and artwork. Confirm business identity, product varieties/prices/weights, real delivery zones/hubs, perishability constraints, content and policies. Configure maintained production authentication and recovery. Run desktop/mobile E2E and accessibility/security/performance testing. Configure approved courier/payment/notification contracts only after official credentials and test environments are available. Never place provider secrets in source, images, client bundles or ordinary chat.

## Recovery and retention

For PostgreSQL, schedule encrypted `pg_dump` backups, retain copies outside the application host and test restoration into a separate database. Back up media because raster uploads are in the database. Restrict database access to the app and operators. Record restore point and verify order/payment/stock consistency before reopening traffic.

For local development, stop the app before copying the entire `.data/` directory. Do not include development databases in source archives. There is no automated production backup job in this release.

Define legally appropriate customer/order retention with the owner before launch. Sessions and rate-limit records require scheduled expiry cleanup; event retention should be limited (proposed: 90 days) after approval. No irreversible automated customer-data deletion is configured.

## GitHub

GitHub tools became available later in the session. The public rifadukrifat-0035/gram-bazaar repository was inspected and contains a different Streamlit/FastAPI voice marketplace. No remote files were modified; see REPOSITORY_NOTE.md. The source archive is ready to import into a private repository. Preserve `.gitignore`; do not commit `.data`, environment secrets, customer exports or generated test credentials. CI should run install, tests, typecheck, lint and build on every change. Keep production deployment behind owner approval until launch acceptance is complete.
