# Gram Bazaar — গ্রাম বাজার

A bilingual seasonal-commerce application for a Rajshahi business. This is a
development edition, not a production-ready release. The repository is a
TypeScript/Next.js modular monolith: its frontend and backend code are separated
by directory, but run and deploy as one application and share one root package
manifest. The independent Cloudflare preview is not synchronized automatically.

## Repository structure

```text
frontend/                 Next.js App Router, React UI, styles, assets and browser tests
  app/                    localized pages and the HTTP API route adapter
  components/             storefront, account, checkout and admin UI
  public/                 static product artwork and fonts
  tests/e2e/              Playwright browser acceptance tests
backend/                  server-side domain, API use cases and persistence
  lib/                    authentication, catalog, orders, reports and DB services
  migrations/             ordered PostgreSQL-compatible SQL migrations
  tests/                  Node domain/API/database tests
shared/                   small runtime-safe utilities used by both sides
scripts/                  root-level setup, development, test and verification tools
docs/                     architecture, operations, deployment and project status
hosting-preview/          separate Vinext/Cloudflare D1 application snapshot
```

`frontend/app/api/[...path]/route.ts` is the HTTP boundary and delegates to
`backend/lib/api/`. Database access, authentication, authorization, business
rules, and migrations stay in `backend/`; browser UI and API clients stay in
`frontend/`. `shared/` contains only code that is intentionally safe and needed
on both sides. There is no separate backend server or second network hop.

`hosting-preview/` is an independently installable Vinext/Cloudflare D1
snapshot with its own package manifest, lockfile, schema and authentication
adapter. It predates some root-app features. Do not copy data or assume feature
parity between it and the main application.

## Quick start

Requires Node.js 22+ and npm. No paid service is needed for local development.

```sh
npm ci
npm run setup
npm run dev
```

Open the URL printed by Next.js, normally `http://localhost:3000/bn`. English:
`/en`; administration: `/admin`. Setup applies the migrations and seeds six
marked demonstration products. It creates no owner unless credentials are
explicitly supplied.

Local development uses PGlite stored in the root `.data/` directory. Stop the
app before running setup against that directory; do not run two app processes
against the same local database. Use PostgreSQL for production or
multi-process deployments.

### Configure the owner securely

In Bash, from the repository root:

```sh
read -r -p 'Owner email: ' ADMIN_EMAIL
read -r -s -p 'Owner password (14+ characters): ' ADMIN_PASSWORD
export ADMIN_EMAIL ADMIN_PASSWORD
npm run setup
unset ADMIN_EMAIL ADMIN_PASSWORD
```

The password is not seeded or stored in source control. Setup-time credentials
are read from the process environment; do not put them in command history.
Production onboarding should use a maintained identity provider and MFA before
launch.

## Root commands

| Command | Purpose |
| --- | --- |
| `npm run setup` | Apply migrations and seed the local demo catalog |
| `npm run dev` | Start the Next.js development server using `frontend/` |
| `npm test` | Run backend domain, API and database tests |
| `npm run test:e2e` | Run isolated Playwright tests against a disposable PGlite database |
| `npm run typecheck` | Type-check frontend and backend TypeScript |
| `npm run lint` | Lint the repository |
| `npm run build` | Build the frontend for production |
| `npm start` | Start the built app; requires PostgreSQL or an explicit local override |

Build before running `npm run test:e2e`. E2E always uses loopback port 4173,
creates a uniquely named temporary database, rejects configured remote database
URLs, and removes only its owned temporary directory when complete. Do not
point browser tests at a hosted or public URL.

For local production-build testing only, set `ALLOW_LOCAL_DB=true` before
`npm start`. Never use this override for a multi-instance deployment.

## Technology and functionality

- Next.js App Router, React, TypeScript, custom CSS and Lucide icons.
- PostgreSQL-compatible SQL migrations; PGlite for local development and
  `pg.Pool` using `DATABASE_URL` for PostgreSQL.
- Bengali/English storefront, product catalog, cart, checkout and customer
  account workflows.
- Transactional COD orders and bulk-weight stock reservation, authentication
  and role-protected admin workflows, reporting, media and audit history.
- Courier, payment and notification adapters are explicitly disabled; the app
  does not claim to book, charge or send anything through an unconfigured
  provider.

The existing custom authentication and rate-limiting implementation is not a
production identity platform. See [docs/PROGRESS.md](docs/PROGRESS.md) for
release gates and remaining work.

## Configuration and PostgreSQL

Copy the safe placeholders in `.env.example` to a Git-ignored `.env.local` as
needed. Never commit credentials. `DATABASE_URL` selects PostgreSQL; omit it
for local PGlite development. `SITE_URL` controls canonical metadata and
`ALLOWED_ORIGINS` optionally lists exact browser origins.

The supplied Compose file provisions only a local PostgreSQL service. Set
`POSTGRES_PASSWORD` securely before starting it; its port is bound to
`127.0.0.1`. For production, provision PostgreSQL with backups and tested
restores, configure `DATABASE_URL` through the host's secret manager, and
follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). `npm run setup` loads
`.env.local` when present.

## Documentation

- [Architecture and invariants](docs/ARCHITECTURE.md)
- [Owner operations](docs/OPERATIONS.md)
- [Deployment and recovery](docs/DEPLOYMENT.md)
- [Implementation status and release gates](docs/PROGRESS.md)
- [Source handoff](docs/HANDOFF.md)

বাংলা: `npm ci`, `npm run setup`, তারপর `npm run dev` চালান। বাস্তব ব্যবসা
চালুর আগে [docs/PROGRESS.md](docs/PROGRESS.md)-এর বাকি কাজ সম্পন্ন করুন।
