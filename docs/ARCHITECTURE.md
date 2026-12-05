# Architecture

## Boundaries

Next.js App Router + React + TypeScript. CSS uses a compact custom component system instead of Tailwind/shadcn; Lucide supplies icons. No proprietary UI or AI API dependency. The PostgreSQL-compatible SQL layer is deliberately small and parameterized instead of adding an ORM.

- `frontend/app/[[...path]]/page.tsx`: validates localized routes; loads public catalogue on the server; emits localized metadata with indexing disabled.
- `frontend/components/Storefront.tsx`: storefront shell, route selection and shared cart/wishlist state.
- `frontend/components/storefront/StorefrontHeader.tsx`: header, navigation, language switch and bag controls.
- `frontend/components/storefront/ProductCard.tsx`: product presentation, package selection and delegated cart/wishlist actions.
- `frontend/components/types/storefront.ts`: canonical storefront presentation types; `frontend/components/storefront-types.ts` remains a compatibility re-export.
- `shared/format.ts`: pure formatting helper used by browser UI and backend notification-domain formatting.
- `frontend/components/Product.tsx`, `frontend/components/Checkout.tsx`, `frontend/components/Tracking.tsx`, `frontend/components/Account.tsx`: focused storefront workflows.
- `frontend/components/Admin.tsx`: authenticated business workspace orchestration, data loading and mutation state.
- `frontend/components/admin/ContentSettingsForm.tsx`: full-record CMS draft and explicit saves; three guided image fields reuse ProductImageEditor/MediaLibrary with stable upload callbacks.
- `backend/lib/content-images.ts`: known CMS image fields and changed-reference validation shared by client and settings API.
- `frontend/components/admin/MediaLibrary.tsx`: reusable owner/admin inline media picker with bounded pagination; selection never persists product data.
- `frontend/components/admin/ProductImageEditor.tsx`: draft reference, upload, actual preview and optional media reuse; Admin owns product saves.
- `backend/lib/media-list.ts`: primary-key keyset metadata listing without blob transfer or schema changes; API handler enforces owner/admin access.
- `frontend/components/admin/AdminLogin.tsx`: staff login presentation and login request boundary.
- `frontend/components/admin/AdminSidebar.tsx`: role-scoped navigation and logout presentation.
- `frontend/components/admin/OverviewSection.tsx`: dashboard overview presentation.
- `frontend/components/admin-data.ts`: typed admin projections, role tabs, filtering and export helpers.
- `frontend/app/api/[...path]/route.ts`: thin request-handler boundary for the catch-all API route.
- `backend/lib/api/request.ts`: request parsing, same-origin/body checks and safe error responses.
- `backend/lib/api/handlers.ts`: API use-case dispatch using the shared domain and database services.
- `backend/lib/catalog.ts`: public-field-only catalogue projection.
- `backend/lib/domain.ts`: Zod schemas, exact pricing, shipping and state transitions.
- `backend/lib/orders.ts`: transactional orders, stock reservation/release/dispatch, order history and audit.
- `backend/lib/auth.ts`: salted scrypt hashes, opaque session tokens, role checks and database-backed rate limits.
- `backend/lib/db.ts`: one database interface; PGlite locally, `pg.Pool` with `DATABASE_URL`.
- `backend/lib/integrations.ts`: courier/payment/notification interfaces and explicitly unavailable adapters.
- `backend/migrations/001_initial.sql`: initial tables and indexes.
- `scripts/setup.ts`: repeatable schema creation and demonstration data.

The root `package.json` owns the shared dependency installation and lifecycle
commands. The Next.js app and route adapter live in `frontend/`; backend
services are imported directly by server routes and server components, not
through a separate HTTP service. Root `.env.example` contains configuration
names only; deployment secrets are supplied out of band.

The UI extractions preserve the existing modular-monolith boundaries. `Storefront`
and `Admin` remain client-side orchestration owners: cart, wishlist, catalogue,
session, admin data, authorization-sensitive mutations and business feedback
state are not duplicated in extracted presentation modules. Extracted modules
receive typed data and callbacks, while authorization remains enforced by API
handlers and domain services. No server-only module is imported into a client
presentation module.

Before R2, the storefront header and product card were embedded in
`Storefront.tsx`, and the admin login/sidebar were embedded in `Admin.tsx`.
R2A added shared types and formatting with backward-compatible exports; R2B
extracted the storefront header and product card; R2C extracted admin login and
sidebar. Remaining debt is the size of the two orchestration shells and their
large view switch statements. Further extraction should be incremental and
must preserve CSS selectors, route semantics and API contracts.

## Data model

Users have roles and JSON address lists. Sessions store SHA-256 hashes of random cookie tokens and expirations. Products belong to categories, store separate Bengali/English fields, prices/costs in poisha, stock/reservations in grams and allowed package weights as JSON. Orders store contact details, immutable item/price/cost snapshots, shipping charge, a private-token hash, a request hash/key, history and optional customer account ID. Stock movements and audit records are append-only through the current application. Settings store shipping configuration and content. Media stores constrained raster uploads. Events store consented anonymous tab-session activity.

## Order invariants

1. Browser prices are ignored; the server reloads all product prices.
2. Every package draws from the same product bulk stock. A stock reservation is measured in grams, not package count.
3. All requested quantities for a product are aggregated before checking availability; duplicate lines cannot evade the stock check.
4. The transaction takes an advisory lock, then row locks in sorted product order. The current global advisory lock serializes checkout for simplicity at small-business scale.
5. The idempotency key is unique. An exact retry returns the existing reference. A changed payload using the same key is rejected.
6. Cancellation releases the reservation once. Dispatch consumes both reserved and on-hand stock once. Redelivery from `failed` does not consume stock again.
7. Returns are quarantined by policy; no automatic sellable restock occurs. Staff explicitly adjust inspected stock with an audit entry.
8. COD payment remains `pending` at shipment. Collection and settlement are recorded separately, and only owner/admin roles may update payment state.
9. No unconfigured adapter claims to have sent a notification, booked a parcel or processed a payment.

All orders are currently COD. There are no unpaid online-payment reservations to expire. COD awaiting-confirmation reservations remain until staff confirm or cancel them; automatic stale-COD expiration remains future work.

## Security and limits

All mutations require a same-origin JSON request; session cookies are HttpOnly, SameSite=Lax and Secure in production. Queries use bound parameters. Zod validates inputs; roles protect administrative data. Guest tracking requires a random private token and omits customer PII. Raster upload MIME is checked by signature and served with `nosniff`; SVG/HTML uploads are rejected. Public APIs omit product costs and customer details. CSV formula prefixes are escaped.

This is a basic custom authentication implementation, not a replacement for a reviewed maintained identity system. Before production: replace/integrate maintained authentication, MFA, account verification, secure recovery and session revocation UI; add edge abuse controls, image decoding/re-encoding, CSP nonce strategy, request tracing and production penetration testing. Rate limits currently include conservative global buckets, so a malicious actor could deny service; use verified trusted-proxy client IPs and per-identity quotas in production.

## Reporting

Amounts are integer poisha. Revenue counts product subtotals of delivered orders. Pending COD excludes cancelled/returned/refunded orders. Settled COD is the total of orders with settlement recorded. Product margin is delivered product revenue minus snapshotted cost; it excludes delivery cost, overhead and taxes. It is explicitly not audited profit. Reporting timestamps use Asia/Dhaka; storage uses timezone-aware PostgreSQL timestamps.

Analytics counts events after opt-in. Sessions are per browser tab, not verified people; daily distinct sessions summed are not a deduplicated 30-day visitor total. No active-user claim is made. Full source/device/cohort reporting remains future work.

## R3 gallery boundary

`backend/migrations/004_product_gallery.sql` adds an ordered JSONB gallery while retaining
`products.image`. `backend/lib/gallery.ts` owns bounded safe entries/duplicate validation.
`ProductGalleryEditor` owns draft presentation; Admin owns explicit saves and
omits protected gallery data from inventory writes. The product handler validates
permissions and persists effective galleries atomically. Public catalogue adds
gallery entries; `ProductGallery` owns localized selection/preview/zoom state.
Cards and commerce retain the primary image. See R3D_GALLERY_PROPOSAL.md.

## CMS conflict boundary

Content writes require expectedContent and compare semantic JSONB snapshots under
a row lock before validation/write. ContentConflictError maps to 409; ApiError
preserves HTTP status for the CMS form. The form owns draft/saved snapshots and
explicit discard/reload reconciliation. There is no unguarded legacy content
writer; shipping settings are unchanged. Test-only admin provisioning is gated
by E2E_ISOLATED and never runs for ordinary setup.

## Chronological media cursor

`backend/lib/media-cursor.ts` validates a versioned timestamp+ID token. `backend/lib/media-list.ts`
uses UTC microsecond text for the cursor and matching tuple order/seeks backed
by `backend/migrations/005_media_chronology.sql`'s expression index; NULL legacy dates sort last. Client code
treats tokens as opaque and keeps page history. No blobs are listed. Optional
scripts/verify-r3-postgres.mjs owns only a fresh network-disabled PostgreSQL
container and validates migrations/SQL independently of production or pg.Pool.

## R4 presentation boundary

The root application keeps its Next.js routes, custom CSS, commerce state and
all R3 API/schema contracts. `frontend/app/editorial.css` is a presentation override layer
loaded after legacy globals; semantic token aliases remain compatible. Local
font faces are declared in `frontend/app/fonts.css`. No UI framework, motion package,
media provider or runtime dependency was introduced.

`frontend/components/presentation/` holds focused browser presentation primitives:
`EditorialMotion`, `EditorialImage`, `HarvestOrnament`, `AccessibleDrawer`.
Storefront still owns cart/wishlist; Admin still owns product saves; R3 media,
gallery and CMS editors retain their existing persistence and conflict handling.
Confirmation heading focus and drawer focus management do not change order or
authentication APIs. Admin remains an English business workspace; Bengali fields
and public Bengali/English routes retain their language behavior.

R4 browser acceptance uses the existing guarded disposable PGlite launcher.
`r4-design.spec.ts` covers interaction/media workspace checks; `r4-audit.spec.ts`
adds six-width bilingual captures, adversarial content, real disposable checkout,
font/resource evidence and reduced motion. Screenshots write to
`/tmp/gram-r4-${R4_CAPTURE_STAGE}`. Representative captures in docs/r4-evidence
are evidence, never runtime product assets. No production database was accessed.

## R5A cart and customer boundary

`backend/lib/cart-domain.ts` owns bounded cart normalization, deterministic maximum merge
and reconciliation messages. `backend/lib/cart.ts` owns authenticated revisioned storage
and owned-order reorder drafts. Cart replacement locks the account then compares
its expected revision; read/write identity is session-derived. Migration 006 is
additive. `frontend/components/shopping/useShoppingCart.ts` owns scoped guest/account drafts,
request generations, bounded saves and explicit conflict reload. Storefront
retains shared cart ownership through this hook; API price/stock authority is
unchanged. Checkout updates saved-cart revisions inside its order transaction.

## R5D/E operations boundaries

Business mutations enqueue internal events and disabled external rows transactionally via `backend/lib/outbox.ts`; external delivery is never called from checkout. Typed test adapters exercise claim/lease/retry behavior without real sends. Unknown outcomes require human/provider reconciliation before any separately reviewed future activation. Admin routes never inject an adapter.

`backend/lib/reporting.ts` owns scoped chronological order keysets, exact-contact customer lookup, repeatable-read financial SQL aggregates, bounded PII-minimized exports and SQL consent metrics. `orders.cost_items` is private immutable reporting data and is deliberately absent from public order items, tracking and customer account projections. Legacy orders retain their aggregate cost and report unavailable per-product breakdown explicitly. Admin loads summaries first and one detail record on demand. Browser navigation stores prior cursors rather than using SQL offsets.

R5F reporting correction: a refund payment state is independent of delivered order status. Gross/delivered/date/product sales and cost predicates exclude payment-marked refunds as well as excluded order states. Recorded shipping expenses still include explicitly recorded costs incurred on returned/refunded parcels. Financial reports are current-state cohorts by order creation date, not a historical cash-flow ledger.

### R5 independent-review corrections

Shipping and manual shipment edits require exact current JSON snapshots under
row locks; omitted snapshots cannot enter a legacy overwrite path. Staff product
responses use explicit projections, with procurement cost restricted to owner/admin.
Inventory writes preserve the locked server cost without receiving or echoing it.
Checkout uses a namespaced request-key advisory lock plus existing account and
lexically ordered product locks; dispatch/cancellation uses the same ordering.
Outbox completion uses an unexpired matching processing lease and checks RETURNING
before reporting confirmation/retry. Unknown outcomes require reconciliation.

The separate R5 review PostgreSQL harness exercises actual application pg.Pool,
authorized API handlers and fake-adapter concurrency inside an owned network-disabled
container over its Unix socket. This complements the retained SQL compatibility
script; neither certifies production Supabase roles, live providers or deployment.
