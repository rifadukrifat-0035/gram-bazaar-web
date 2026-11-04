# Route Acceptance Matrix

## R0 verification method

Verified against the root application on
`planning/architecture-stabilization` using:

- `DATA_DIR=/tmp/gram-bazaar-r0-db DATABASE_URL= npm run setup`
- production server via `npm start` with the disposable database
- HTTP smoke requests to every route listed in `app/[[...path]]/page.tsx`
- browser navigation with Chromium to every Bengali/English route, collecting
  HTTP status, heading, body text, and page errors
- the supplied `npm run test:e2e` suite on desktop and mobile

The broad browser sweep reported no 5xx responses, browser page errors, or
console errors for the tested valid routes. It is still a smoke/acceptance
check, not proof that every interaction or role workflow is complete.

### Status vocabulary

- **Working and functionally verified**: route rendered and its relevant
  tested interaction passed.
- **Rendering but incomplete**: route renders, but content or required
  workflow is explicitly partial/demo/pending.
- **Rendering with a functional defect**: route renders but observed behavior
  conflicts with its pathname or expected workflow.
- **Broken or inaccessible**: route produced an error or could not be reached.
- **Not implemented**: no corresponding supported route/feature exists.
- **Not verified due to environment limitations**: source/API exists but the
  required role, provider, or environment was unavailable.

## 1. Route matrix

| Route(s) | Source owner/evidence | HTTP/browser result | Classification | Notes and priority |
| --- | --- | --- | --- | --- |
| `/` | `app/[[...path]]/page.tsx` root redirect | HTTP 307 to `/bn` | Working and functionally verified | Intentional Bengali default; P3 documentation/SEO note |
| `/bn`, `/en` | `Storefront.tsx`, `slug === ""` | HTTP 200; localized h1; no browser errors | Working and functionally verified | Homepage Concept A implementation is preserved |
| `/bn/shop`, `/en/shop` | `slug === "shop"` catalogue branch | HTTP 200; localized catalogue headings | Working and functionally verified | Search/filter/sort interactions not all independently covered |
| `/bn/search`, `/en/search` | `slug === "search"` catalogue branch | HTTP 200; localized catalogue headings | Working and functionally verified | Search input exists; add focused search acceptance test |
| `/bn/wishlist`, `/en/wishlist` | catalogue branch plus local wishlist | HTTP 200; localized headings | Working and functionally verified | Persistence and empty-state behavior need focused tests |
| `/bn/cart`, `/en/cart` | `bag` branch in `Storefront.tsx` | HTTP 200; empty bag h2 and CTA | Working and functionally verified | Empty state is expected; full quantity/weight/remove flow needs dedicated coverage |
| `/bn/checkout`, `/en/checkout` | `Checkout.tsx` | HTTP 200; empty-cart state when no cart | Working and functionally verified | Checkout form and guest COD flow passed supplied E2E in English; Bengali form coverage is missing |
| `/bn/tracking`, `/en/tracking` | `Tracking.tsx` | HTTP 200; localized tracking form | Working and functionally verified | Invalid-token and successful tracking are API-tested; browser success path needs coverage |
| `/bn/account`, `/en/account` | `Account.tsx` | HTTP 200; account/login shell | Working and functionally verified | Authenticated account, saved addresses and reviews are not browser-verified |
| `/bn/login`, `/en/login` | `Account.tsx` | HTTP 200; sign-in form | Working and functionally verified | Login UI and API exist; browser authentication not covered |
| `/bn/register`, `/en/register` | `Account.tsx` | HTTP 200; **sign-in form initially**, not registration form | Rendering with a functional defect | The component defaults `register` to `false` and does not derive it from `slug`; a user must click “Create an account”. P1 repair: initialize mode from route or make `/register` explicit while preserving toggle |
| `/bn/about`, `/en/about` | static content branch | HTTP 200; localized content and image | Rendering but incomplete | Seeded copy is development/draft content; owner must verify claims and image |
| `/bn/contact`, `/en/contact` | static contact branch | HTTP 200 | Rendering but incomplete | Contact values are seed/demo values pending owner verification |
| `/bn/faq`, `/en/faq` | static content branch | HTTP 200 | Rendering but incomplete | Content is editable text, not structured/manageable FAQ entries; P2 product gap |
| `/bn/shipping`, `/en/shipping` | static content branch | HTTP 200 | Rendering but incomplete | Seeded policy is explicitly a draft; delivery zones and final policy are pending |
| `/bn/returns`, `/en/returns` | static content branch | HTTP 200 | Rendering but incomplete | Seeded policy is explicitly a draft |
| `/bn/privacy`, `/en/privacy` | static content branch | HTTP 200 | Rendering but incomplete | Seeded privacy text requires legal/owner review and retention implementation |
| `/bn/terms`, `/en/terms` | static content branch | HTTP 200 | Rendering but incomplete | Seeded terms are explicitly a draft |
| `/bn/products/patali`, `/en/products/patali` | product existence check plus `Product.tsx` | HTTP 200; localized detail | Working and functionally verified | Supplied E2E verifies weight selection and add-to-cart; product image notice is too generic for merchant images (P2, see media plan) |
| `/bn/products/<unknown>`, `/en/products/<unknown>` | server `notFound()` | HTTP 404; not-found page | Working and functionally verified | Correct missing-product behavior |
| `/bn/category/jaggery`, `/en/category/jaggery`, `/bn/category/mango`, `/en/category/mango` | category filter in `Storefront.tsx` | HTTP 200; localized catalogue | Working and functionally verified | Seasonal availability is data-driven; category-specific empty/available states need focused assertions |
| `/bn/category/<unknown>`, `/en/category/<unknown>` | route only checks `startsWith("category/")` | HTTP 200 with an empty catalogue view | Rendering with a functional defect | Unknown category is indistinguishable from an empty valid category. P1/P2 decision: return 404 or show an explicit no-such-category state; do not infer category validity from pathname |
| `/admin` | `page.tsx` special case and `Admin.tsx` | HTTP 200; unauthenticated staff login visible | Working and functionally verified | Supplied Playwright test verifies access gate; authenticated role workflows are not browser-verified |
| `/admin/<anything>` | `path[0] === "admin"` special case | HTTP 200; same admin login | Rendering with a functional defect | Unknown admin subroutes are silently accepted. P2: reject unsupported subpaths or deliberately document one admin entry route |
| `/robots.txt` | `app/robots.ts` | HTTP 200 | Working and functionally verified | Indexing is disabled by current metadata/robots policy |
| any other non-localized public path | `page.tsx` validation and `notFound()` | HTTP 404 | Working and functionally verified | `/not-a-route` returned 404 |

## 2. Navigation inventory

Inspected source links and verified their destination families:

- Header: localized home, shop, jaggery category, mango category, about,
  language switch, search, account, cart/menu.
- Product cards: product detail routes and category/shop entry points.
- Product detail: checkout-related actions and shipping.
- Cart drawer/page: shop, checkout, full cart.
- Checkout: tracking after confirmation, terms and privacy.
- Footer: shop, both categories, wishlist, tracking, shipping, returns, FAQ,
  contact, admin, privacy, terms.
- Account: shop and account-owned workflows.
- Admin: storefront return, storefront visit, sign-out; internal tabs are
  stateful controls rather than URL routes.

No broken href was observed in the smoke sweep. Admin tab deep links do not
exist, so browser refresh cannot preserve a selected admin section.

## 3. Functional coverage and limitations

### Verified

- HTTP route rendering in Bengali and English for all supported public route
  groups.
- Default root redirect and invalid product/invalid general path behavior.
- No browser page errors or console errors in the broad route sweep.
- English guest COD checkout, private order reference, language switch with
  cart, viewport fit, and unauthenticated admin gate in the supplied six
  desktop/mobile Playwright tests.
- Unit/API coverage for authoritative prices, configured weights, stock
  reservation, anti-overselling, idempotency, state transitions,
  authentication, tracking privacy, media upload validation, roles and
  account/review behavior.

### Not verified in R0

- Authenticated owner/admin/orders/inventory browser workflows; no owner
  credential was created for this audit.
- Bengali browser checkout and full Bengali form validation.
- PostgreSQL multi-connection behavior, backup/restore, production proxy,
  email/SMS/courier/payment adapters, and hosted preview parity.
- Keyboard-only, screen-reader, Lighthouse/Core Web Vitals, 320px/360px/390px
  manual layout, slow-network, image failure, and reduced-motion audits.
- Full Admin CMS/media replacement, CSV download, print invoice, analytics
  chart behavior, review moderation, and customer notes in a browser.

## 4. Repair backlog

| Priority | Finding | Evidence | Safe repair strategy | Acceptance gate |
| --- | --- | --- | --- | --- |
| P1 | `/register` opens sign-in mode | Browser sweep of `/bn/register` and `/en/register`; `Account.tsx` initializes `register=false` | Derive initial mode from route without removing the existing toggle | Bengali/English registration E2E, login regression, API auth tests |
| P1 | Unknown category returns empty 200 | Browser sweep `/bn/category/unknown`; catch-all accepts prefix | Validate category ID against loaded categories or provide explicit unknown-category 404 state | Valid categories, unknown category, empty valid category tests |
| P2 | `/admin/*` silently maps to admin root | `page.tsx` checks only `path[0] === "admin"` | Decide whether to reject extra segments or document them; prefer explicit route contract | `/admin` gate and `/admin/unknown` behavior test |
| P2 | Merchant image can be labeled demo or “actual merchandise may differ” | `Storefront.tsx` product-card heuristic and `Product.tsx` static note | Centralize image provenance metadata/labels without changing stored paths | Demo assets, uploaded media, HTTPS URL, CMS image acceptance |
| P2 | CMS/FAQ/policy content is free-form and draft | `Admin.tsx` settings form, seeded content, Operations docs | Add preview/field guidance and typed validation incrementally; preserve JSON keys | Owner CMS browser test and backward-compatible settings test |
| P2 | Authenticated admin workflows lack browser coverage | `Admin.tsx` and API exist; no owner credentials in R0 | Add disposable owner fixture and role-specific Playwright project | Owner/admin/orders/inventory matrix |
| P3 | Admin tabs are not addressable/deep-linkable | `Admin.tsx` local `tab` state | Add query/hash state only after role and refresh behavior are specified | Refresh/deep-link tests |
| P3 | Metadata always uses generic section strings and indexing is disabled | `page.tsx` metadata | Perform SEO decision and localized metadata audit after content approval | Metadata/canonical/robots checks |

## 5. R0 decisions needing owner approval

- Should an unknown category be a hard 404, or a valid empty collection
  page with a clear “collection not found” message?
- Should `/register` be a distinct initial mode while preserving the toggle?
- Should admin remain a single non-deep-linkable workspace, or should tabs be
  URL-addressable?
- Which policy, contact, social, and product claims are approved for
  publication?
- Which browser role fixtures may be used for future acceptance tests?

## 6. Phased acceptance checklist

- [ ] Owner approves the P1/P2 route backlog and expected semantics.
- [ ] Add route contract tests for root redirect, valid/unknown products,
  valid/unknown categories, `/register`, and `/admin/*`.
- [ ] Add Bengali and English browser tests for every customer route group.
- [ ] Add authenticated disposable fixtures for each staff role.
- [ ] Add interaction coverage for search, wishlist, cart edits, tracking,
  account addresses/reviews, admin CMS/media, CSV and print.
- [ ] Add desktop/mobile viewport checks and reduced-motion/accessibility
  checks.
- [ ] Re-run unit, typecheck, lint, build, route smoke and Playwright after
  each isolated repair PR.

