# Architecture Reorganization Plan

## R0 scope and evidence

This is a discovery document for the root Next.js application on branch
`planning/architecture-stabilization`. It records the implementation that was
actually inspected; it is not a proposal to rebuild the product. No
application source, schema, database data, `hosting-preview/`, or
`design-studies/` was changed for R0.

Evidence reviewed:

- Root source tree, package manifest, migrations, tests, and current build
  output.
- `README.md`, `docs/ORIGINAL_REQUIREMENTS.md`, `docs/ARCHITECTURE.md`,
  `docs/DESIGN_SYSTEM.md`, `docs/PROJECT_REVIEW_HANDOFF_BN.md`,
  `docs/OPERATIONS.md`, and `docs/PROGRESS.md`.
- The approved Concept A reference in `design-studies/concept-a/`.
- A disposable local PGlite database seeded with `npm run setup`.
- HTTP smoke tests for every supported route, public API checks, a browser
  sweep of Bengali and English pages, and the supplied Playwright suite.

The latest implementation is authoritative when older documentation
disagrees. In particular, the root application and `hosting-preview/` are two
independent applications, not two deployments of one shared package.

## 1. Verified architecture baseline

### Runtime and dependency boundary

The root application is a Next.js App Router modular monolith using React,
TypeScript, custom CSS, Lucide icons, Zod, Node's test runner, and Playwright.
It does not use Tailwind, shadcn, an ORM, a separate backend service, or a
third-party authentication provider. The package boundary is intentionally
small and currently suitable for a small business.

`app/[[...path]]/page.tsx` is a server-rendered catch-all page. It validates
the public route prefix, loads the public catalogue, and passes initial data to
the client `Storefront`. `app/api/[...path]/route.ts` is a catch-all API route
that delegates to `lib/api/request.ts` and `lib/api/handlers.ts`.

### Frontend responsibilities

| Area | Current owner | Verified responsibility |
| --- | --- | --- |
| Document shell and global design | `app/layout.tsx`, `app/globals.css` | HTML shell, metadata defaults, tokens, responsive layout, motion, component selectors |
| Public routing and initial render | `app/[[...path]]/page.tsx` | Localized route validation, metadata, catalogue loading, product existence check |
| Storefront shell | `components/Storefront.tsx`, `components/storefront/StorefrontHeader.tsx`, `components/storefront/ProductCard.tsx` | Route-to-view selection, catalogue filtering, shared cart/wishlist state, consent, client API calls; extracted header and product presentation |
| Product detail | `components/Product.tsx` | Weight selection, quantity, image zoom, add/buy actions |
| Checkout | `components/Checkout.tsx` | Delivery form, session draft/idempotency identity, quote display, COD order submission |
| Account | `components/Account.tsx` | Login/register toggle, orders, reviews, addresses, language preference |
| Tracking | `components/Tracking.tsx`, `components/Timeline.tsx` | Private token lookup and order history |
| Admin UI | `components/Admin.tsx`, `components/admin/AdminLogin.tsx`, `components/admin/AdminSidebar.tsx`, `components/admin/OverviewSection.tsx` | Authentication/data orchestration, role-scoped navigation, products, orders, customers, reports and settings; extracted login/sidebar presentation |
| Admin projections/helpers | `components/admin-data.ts` | Admin types, role tabs, filtering, CSV, product drafts and display helpers |

### R2 implementation map

| Package | Previous location | Resulting module | Ownership |
| --- | --- | --- | --- |
| R2A | `components/storefront-types.ts`, `components/client.ts` | `components/types/storefront.ts`, `lib/format.ts` plus compatibility re-exports | Shared presentation types and pure formatting; no business calculations moved |
| R2B | Embedded header and product card in `components/Storefront.tsx` | `components/storefront/StorefrontHeader.tsx`, `components/storefront/ProductCard.tsx` | Presentation and local package selection; parent retains persistent state and API actions |
| R2C | Embedded login and sidebar in `components/Admin.tsx` | `components/admin/AdminLogin.tsx`, `components/admin/AdminSidebar.tsx` | Login/navigation presentation; parent retains session, role, data and mutation state |
| Client transport | `components/client.ts` | JSON API calls, localized error mapping, money formatting |

The storefront is a large client component and currently owns route selection
for all customer pages. That is a maintainability concern, not evidence that
the current behavior should be discarded.

### Backend and domain responsibilities

| Area | Current owner | Verified responsibility |
| --- | --- | --- |
| Request boundary | `app/api/[...path]/route.ts`, `lib/api/request.ts` | Catch-all HTTP route, JSON parsing, same-origin and body checks, error response |
| Use-case dispatch | `lib/api/handlers.ts` | Catalogue, auth, order, tracking, account, event, admin and media operations |
| Public projection | `lib/catalog.ts` | Public product fields, settings, categories and approved reviews; omits cost/reserved/customer data |
| Business invariants | `lib/domain.ts` | Zod checkout/product schemas, money arithmetic, shipping fees, status transitions |
| Orders and inventory | `lib/orders.ts` | Transactional order creation, authoritative price/weight checks, reservation/release/dispatch, history and audit |
| Authentication | `lib/auth.ts` | scrypt password hashes, opaque hashed session cookies, role checks and database rate limits |
| Database adapter | `lib/db.ts` | PGlite local fallback, PostgreSQL pool, migrations, queries and transactions |
| Integrations | `lib/integrations.ts` | Explicitly unavailable courier/payment/notification contracts |
| Analytics | `lib/metrics.ts` and event handlers | Opt-in anonymous tab-session summaries |
| Setup | `scripts/setup.ts`, `migrations/*.sql` | Idempotent schema setup, demo seed and optional owner creation |

Critical commerce logic is server-side. The browser may display prices,
availability and delivery quotes, but `lib/orders.ts` reloads product rows
inside a transaction, validates configured weights, calculates authoritative
price and reserves shared bulk stock in grams.

### Database and persistence

The schema is a relational PostgreSQL-compatible model with JSON fields where
the current domain is document-like:

- Identity: `users`, `sessions`, `rate_limits`.
- Catalogue: `categories`, `products`, `settings`, `media`.
- Commerce: `orders`, `inventory`, `audit`.
- Customer tools: `carts`, `preferences`, `customer_notes`, `reviews`.
- Analytics: `events`.

Local development uses PGlite in `.data/`; configured deployments use
`DATABASE_URL` and `pg.Pool`. Migrations are plain SQL. The current
transaction helper uses PGlite transactions locally and a checked-out
PostgreSQL connection for production. The order path uses a global advisory
transaction lock, which is intentionally simple but a future scale
constraint.

### Authentication and roles

Registration and login create database sessions represented by a random
HttpOnly, SameSite cookie whose stored value is SHA-256 hashed. Roles are
`owner`, `admin`, `orders`, `inventory`, and `customer`. `requireRole` is
enforced in API handlers. The `/admin` UI additionally refuses customers and
shows a staff login.

This is a working custom implementation, not a production identity platform.
Password recovery, email verification, MFA, staff provisioning/revocation
UI, session management UI, trusted-proxy rate-limit identity and independent
security review remain release gates.

### Cart, checkout, inventory, and orders

Guest cart state is browser local storage. Authenticated carts are merged
through `account/cart`. Checkout draft fields and the idempotency attempt are
stored in session storage. The server:

1. Validates the checkout contract with Zod.
2. Locks the checkout path and product rows.
3. Aggregates duplicate product lines by product.
4. Verifies active status, configured package weights, and available stock.
5. Reloads prices, cost and shipping settings.
6. Inserts immutable order/item snapshots and reserves grams.

Status transitions are explicitly defined in `lib/domain.ts`. Cancellation
releases reserved stock, dispatch consumes reserved/on-hand stock, and returns
do not automatically restock. COD payment remains pending until owner/admin
reconciliation. These invariants are covered by `tests/core.test.ts` and must
not move into presentation components.

### CMS and media

Products store an `image` path or HTTPS URL. The `media` table stores base64
PNG/JPEG/WebP uploads; `admin/media` validates signatures and a 2 MB limit,
then returns `/api/media/<id>`. The product editor assigns that URL to the
product and requires the owner to save the product separately.

Homepage image settings (`hero_image`, `mango_image`, `story_image`) are JSON
content settings edited through the Admin Settings form. They are intentionally
not rewritten or normalized by the storefront. Existing values, including
`/liquid.svg`, must remain valid.

Current image classification is partly convention-based. Product cards call
`/api/media/` paths product images and label other paths demo images; product
detail text currently says the image is a demo regardless of source. Homepage
Concept A work has a more explicit known-demo list, but a full media library,
preview workflow, replacement/deletion controls, and image metadata are not
present.

## 2. Current organizational problems

These are maintainability findings, not authorization to rewrite:

1. `components/Storefront.tsx` combines route dispatch, layout, catalogue
   filtering, cart state, consent, analytics, image classification and several
   page views in one file.
2. `components/Admin.tsx` combines authentication gate, data loading, role
   policy, tab navigation, forms, upload flow, order operations, reporting,
   CMS, and customer/review controls.
3. `lib/api/handlers.ts` is a large string-route dispatcher. It is a useful
   boundary today, but use cases and validation are difficult to discover and
   independently test.
4. Public and admin data types live in separate ad hoc files and several
   components still use `any`; authoritative domain types are not shared
   consistently with UI projections.
5. The catch-all route is convenient but hides page ownership and allows
   prefix-based edge cases such as unknown category pages and `/admin/*`.
6. Content settings are free-form key/value JSON. This preserves owner
   flexibility but makes image fields, translation parity, and preview
   validation hard to discover.
7. Root and `hosting-preview/` duplicate names without a package boundary.
   Contributors can easily fix one application while assuming the other is
   synchronized.
8. Existing documentation contains historical test counts and statements that
   no longer describe the current branch. The root README should be finalized
   only after repair phases, not replaced during R0.

## 3. Proposed modular-monolith organization

This is a target organization for incremental refactoring, not a directory
move in R0:

```text
app/
  (storefront)/...                 # explicit public route entry points
  admin/...                        # optional later route entry point
  api/...                          # transport-only route handlers
components/
  ui/                              # stable visual primitives
features/
  storefront/                      # shell, navigation, catalogue, pages
  checkout/                        # cart, checkout form, confirmation
  account/                         # auth/account/reviews/addresses
  tracking/                        # tracking and timeline
  admin/                           # dashboard sections and admin forms
  media/                           # upload/preview/image metadata UI
lib/
  domain/                          # schemas and business invariants
  services/                        # catalog, orders, account, analytics use cases
  repositories/                    # database queries/projections
  auth/                            # session and role policy
  integrations/                    # unavailable/real provider contracts
  db/                              # adapter, transaction and migrations boundary
```

The current code can reach this shape without a separate frontend or backend
application. Server-only services remain importable by route handlers and
server components; client feature modules call typed API clients rather than
database code.

### Exact refactor proposals and safe order

Observed page repairs and regression coverage must precede high-risk service
extraction. The route findings are concrete behavior gaps; extracting large
services before locking those behaviors would make regressions harder to
localize.

| Order | Existing files | Target boundary | Dependent imports/callers | Risk | Required tests |
| --- | --- | --- | --- | --- | --- |
| 1 | `docs/ROUTE_ACCEPTANCE_MATRIX.md` findings: `/register`, unknown categories, `/admin/*` | Small isolated route repairs | `Account.tsx`, `app/[[...path]]/page.tsx`, route links | Changing route semantics or preserving an unintended empty page | route contract tests, Bengali/English browser checks, invalid-route tests |
| 2 | `components/Storefront.tsx`, `components/Checkout.tsx`, `components/Account.tsx`, `components/Tracking.tsx` | Focused interaction coverage before extraction | existing Playwright suite and new route tests | False confidence from HTTP-only checks; Bengali/English and cart/account regressions | search, wishlist, cart, login/register, tracking, Bengali checkout, desktop/mobile E2E |
| 3 | `components/storefront-types.ts`, `components/admin-data.ts`, `lib/domain.ts` | `lib/domain/*` plus typed UI projections | `Storefront.tsx`, `Product.tsx`, `Checkout.tsx`, `Admin.tsx`, tests | Type drift or client importing server-only code | `npm test`, typecheck, product/checkout E2E |
| 4 | `lib/catalog.ts`, public portions of `lib/api/handlers.ts` | `lib/services/catalog.ts`, `lib/repositories/catalog.ts` | API handler and `page.tsx` | Public-field leakage or changed ordering | catalogue API contract test, route smoke |
| 5 | `lib/orders.ts`, order branches in `handlers.ts` | `lib/services/orders.ts`, `lib/repositories/orders.ts` | order API, admin order API | Stock or idempotency regression | all commerce tests, concurrent checkout, PostgreSQL integration |
| 6 | `lib/auth.ts`, auth branches in `handlers.ts` | `lib/auth/*`, `lib/services/account.ts` | Admin, Account, client API | Session/role regression | auth tests, unauthenticated admin, cookie checks |
| 7 | `lib/db.ts`, migration loading in `scripts/setup.ts` | `lib/db/*` | all services and tests | PGlite/PostgreSQL divergence | unit tests, PostgreSQL integration, migration restore |
| 8 | `components/Storefront.tsx` | `features/storefront/*`, preserving existing CSS classes | `page.tsx`, existing links, all E2E selectors | Hydration, cart, language, route behavior | route sweep, Bengali/English E2E, mobile |
| 9 | `components/Admin.tsx`, `components/admin/OverviewSection.tsx` | `features/admin/*` | `/admin`, admin-data imports, role APIs | Permission or form loss | owner/inventory/orders role matrix, upload/CMS E2E |
| 10 | `app/[[...path]]/page.tsx` | explicit route modules only after behavior parity | all localized links and metadata | 404/redirect/canonical changes | complete route matrix and invalid-route tests |

Each step should be a small PR that first extracts without behavior change,
then adds tests, then removes only proven dead code. Do not mix a route
rewrite, visual redesign, schema change, and service extraction in one PR.

### Decisions needing owner approval

- Whether to retain the catch-all public route for a future phase or adopt
  explicit App Router segments after a route-parity test is in place.
- Whether a future `features/` directory is preferred over keeping the
  current flat `components/` directory.
- Whether custom authentication remains acceptable for a private demo, and
  which maintained identity/MFA approach is approved before production.
- Whether content settings should remain flexible JSON or gain a typed,
  backwards-compatible content schema.
- Whether the two application trees need shared documentation only, or an
  explicitly versioned shared contract package later.

## 4. Phased implementation checklist

- [ ] Freeze this R0 baseline and owner-approved priorities.
- [ ] Repair the observed route findings or approve their intended semantics.
- [ ] Add route and API contract tests before any service extraction.
- [ ] Add focused interaction coverage for search, wishlist, cart, account,
  login/register, tracking, and Bengali checkout before extraction.
- [ ] Add role-matrix tests for owner/admin/orders/inventory/customer.
- [ ] Extract typed domain/projection modules without changing contracts.
- [ ] Extract catalogue, orders, auth, account, and media services one at a
  time.
- [ ] Split storefront and admin UI by feature while preserving class names,
  links, translations, and selectors.
- [ ] Repair the route findings in `docs/ROUTE_ACCEPTANCE_MATRIX.md`.
- [ ] Stabilize the existing media workflow according to
  `docs/MAINTENANCE_AND_MEDIA_PLAN.md`.
- [ ] Re-run unit, typecheck, lint, build, route smoke, Bengali/English,
  desktop/mobile, checkout/inventory, and admin tests after every phase.
- [ ] Only after behavior parity, consider explicit route modules or further
  visual refactoring.
- [ ] Finalize the root README from the checklist in the maintenance plan and
  route matrix.
- [ ] Owner reviews the audit and explicitly approves implementation PRs.
