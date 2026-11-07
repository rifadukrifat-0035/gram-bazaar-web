# Gram Bazaar — গ্রাম বাজার

A runnable bilingual seasonal-commerce development edition for a Rajshahi business. **This is not yet a production-ready release.** Core commerce and administrative APIs are implemented and tested, with focused customer/admin browser workflows verified in the isolated E2E suite. See [docs/PROGRESS.md](docs/PROGRESS.md) for the explicit acceptance checklist.

## Quick start

Requires Node.js 22+ (developed and tested on Node 24.22.1), npm and approximately 1 GB free disk space. No paid service is needed for local development.

```sh
npm ci
npm run setup
npm run dev
```

Open the URL printed by Next.js, normally `http://localhost:3000/bn`. English: `/en`; administration: `/admin`. `setup` applies the SQL schema and seeds six clearly marked demonstration products. It does not create an admin account unless credentials are explicitly provided.

**Stop the app before running setup against local PGlite.** PGlite is a single-process development database stored in `.data/`. Do not start two application processes against that directory. Use PostgreSQL for production and multi-process deployments.

## Create a local demonstration owner securely

In a Bash terminal, from the project directory:

```sh
read -r -p 'Owner email: ' ADMIN_EMAIL
read -r -s -p 'Owner password (14+ characters): ' ADMIN_PASSWORD
export ADMIN_EMAIL ADMIN_PASSWORD
npm run setup
unset ADMIN_EMAIL ADMIN_PASSWORD
```

No password is included in the archive or seeded by default. Password input is hidden and not put in command history. Run this while the local app is stopped. Re-running with the same email explicitly updates that account's password and owner role. This command is local-only. PostgreSQL/production setup is refused before schema initialization, demo seeding or owner mutation. Real owner onboarding remains an approved maintenance/MFA rollout gate.

## Commands

| Command             | Purpose                                                                             |
| ------------------- | ----------------------------------------------------------------------------------- |
| `npm run setup`     | Local PGlite only: apply checksum migrations, seed demo catalogue, optionally configure demo owner |
| `npm run dev`       | Start normal Next.js local development server                                       |
| `npm test`          | Run isolated database and domain/API tests                                          |
| `npm run typecheck` | Check TypeScript                                                                    |
| `npm run lint`      | Run Next.js ESLint rules                                                            |
| `npm run build`     | Build the application                                                               |
| `npm start`         | Run built server with validated HTTPS/PostgreSQL configuration                 |
| `npm run test:e2e`  | Build-backed Playwright scenarios against a newly seeded, disposable local PGlite instance on `127.0.0.1:4173` |

`ALLOW_LOCAL_DB=true` is prohibited in production mode. Use `npm run dev` for ordinary local development or the marker-owned `npm run test:e2e` harness for production-build browser tests. `npm run preview:owner` creates a fresh disposable, loopback-only development preview with synthetic accounts and private per-run access credentials. It refuses production mode, external databases, inherited app secrets, private env files and public host bindings; stopping removes its owned demo database. Managed `--strictPort` flags use this same safe launcher. See `docs/R6_OWNER_PREVIEW_GUIDE.md` for owner review and protected hosting boundaries.

### Safe browser tests

`npm run test:e2e` starts `scripts/e2e-server.mjs`, never reuses an existing
server, and always targets `http://127.0.0.1:4173`. The wrapper creates a
uniquely named directory under the operating system temporary directory,
initializes it with the demo seed, and removes that exact directory when the
server exits. In isolated mode, `lib/db.ts` rejects every database URL except
the explicit test sentinel and requires the uniquely named temporary directory,
then opens PGlite only. This prevents `.env.local` Supabase/PostgreSQL settings
from being used by the E2E server. The wrapper fails before serving if setup
or any isolation invariant fails. Do not override `E2E_BASE_URL` or run E2E
against a hosted or public URL.

## What works in the implementation

- Server-rendered Bengali/English storefront, editable hero text and announcement, category pages, searchable/filterable products, details, package selection, cart, wishlist and policy pages.
- Guest COD order creation, shared bulk-weight stock reservation, duplicate-request protection and token-protected tracking.
- Customer registration/login, secure session cookies, saved address records and account order history.
- Staff authentication and role checks; product/category editing, PNG/JPEG/WebP photo upload, availability and stock editing, orders, manual courier reference, separate COD collection/settlement states, CSV export and print invoice view. Focused browser coverage exercises owner/staff navigation, order transitions, product/media workflows, CMS, analytics, CSV export and invoice-print actions; generated CSV contents/print output, COD settlement controls and courier-detail editing still need browser verification.
- Consent-based first-party page/cart/checkout event recording and administrative summaries; genuine local data rather than fabricated sales.
- PostgreSQL-compatible relational schema and local PGlite fallback; production connection selected through `DATABASE_URL`.
- Explicitly disabled courier, email/SMS and online-payment adapter contracts. No external notifications or bookings are simulated.

## Important limits

The private hosted demo is available at https://gram-bazaar-rajshahi-demo.foxymole1.chatgpt.site and requires the owner's ChatGPT sign-in. Hosted API checks verified guest COD creation, idempotent retry, token-protected tracking and unauthenticated admin rejection. The isolated local evidence is 29 passing Node unit/API tests and 24 passing Playwright tests across desktop and mobile; this is focused browser acceptance, not complete product acceptance. The PostgreSQL driver path has not been integration-tested.

Product images include AI-generated demonstration images and original SVG placeholders. Prices, stocks, hubs, policies and unconfirmed product names are demo content. Verify them before real sales. Courier, SMS/email and online payments remain disabled.

## Repository layout and handoff

This repository preserves two independently installable source trees:

- Repository root: the latest Next.js application, with PGlite/PostgreSQL support, customer carts, review moderation and analytics additions.
- `hosting-preview/`: a snapshot of the separately deployed Vinext/Cloudflare D1 preview. This snapshot predates some root application additions. It is not automatically synchronized with the root application.

The hosted preview uses a different database and authentication adapter, including an owner-only ChatGPT dashboard entry. Its hosting project configuration is included, but secrets are not. GitHub commits do not automatically deploy either application. See `docs/HANDOFF.md` for the precise checkpoint and exclusions.

## PostgreSQL and Supabase safety

`npm run setup` loads `.env.local` but **refuses every PostgreSQL URL and production mode** before connecting. It is a local demo/E2E seed command, not a migration or first-owner workflow. Never use it against an existing store.

The R6 checksum/advisory-lock migration engine and real PostgreSQL dump/restore rehearsal are documented in [R6C migration safety](docs/R6C_MIGRATION_SAFETY.md). Only disposable, network-disabled fixture databases were tested. A separately reviewed migration-only maintenance procedure, verified backup, real-role/RLS checks and explicit owner approval remain required before any persistent-database operation. See the [Supabase recovery checklist](docs/R6C_SUPABASE_RECOVERY_CHECKLIST.md).

Use secret storage, a dedicated restricted runtime role, approved pool sizing and certificate-verified TLS for a future authorized deployment. Do not put database passwords in command history, Git, chat or client bundles. The optional Compose service is local development infrastructure only.

## Documentation

- [Architecture and invariants](docs/ARCHITECTURE.md)
- [Owner operations](docs/OPERATIONS.md)
- [Deployment and recovery](docs/DEPLOYMENT.md)
- [Implementation report and remaining work](docs/PROGRESS.md)
- [Verified research references](docs/REFERENCES.md)

বাংলা: আগে `npm ci`, তারপর `npm run setup`, তারপর `npm run dev` চালান। এই সংস্করণে নমুনা অর্ডার পরীক্ষা করুন। বাস্তব ব্যবসা চালুর আগে `docs/PROGRESS.md`-এর বাকি কাজ ও browser tests সম্পন্ন করতে হবে।


## R6 security, privacy and browser validation (current feature branch)

R6 source implements encrypted TOTP-based privileged authentication with
pre-MFA challenges, one-time recovery codes, legacy-session denial and
session revocation. A secure enrollment invitation and server-side MFA key
are required; no real production key has been provisioned. The original
customer/password and guest COD flows are deliberately preserved.
Non-destructive privacy export/correction/deletion-*review* requests are
also present; the site never automatically erases customer records.

Last fully verified CI before the latest privacy/MFA browser additions:
https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42261720880
(132/132 Node tests; 96 full browser passes, six intentional width/project
skips; isolated PostgreSQL migration and restore success). Latest source
commit `8f10d91c` awaits run
https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42264033043
for the added forced-MFA UI test and privacy functionality. Do not interpret
unverified source or older README test totals as a release certificate.
See `docs/R6_PROGRESS.md` and `docs/R6_RELEASE_READINESS.md`.
