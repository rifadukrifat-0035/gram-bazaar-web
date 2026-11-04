# Route Acceptance Matrix

## R0 verification method

Verified against the **root application** on
`planning/architecture-stabilization` using a disposable local database. These
results do not establish parity with the separate `hosting-preview/`
application or its hosted deployment.

The verification used:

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

- **Route rendering verified**: HTTP/browser rendering, localized content, and
  no observed page/console errors were checked; interactions were not
  established unless separately stated.
- **Specific interaction verified**: the named interaction passed in the
  supplied Playwright/API/browser evidence. This does not imply every
  interaction on that route is covered.
- **Interaction not yet tested**: the route rendered, but the relevant
  client interaction was not exercised in R0.
- **Functionality incomplete**: the route renders, but content or required
  workflow is explicitly partial/demo/pending.
- **Observed functional defect**: the route renders but observed behavior
  conflicts with its pathname or expected workflow.
- **Broken or inaccessible**: route produced an error or could not be reached.
- **Not implemented**: no corresponding supported route/feature exists.
- **Not verified due to environment limitations**: source/API exists but the
  required role, provider, or environment was unavailable.

## 1. Route matrix

| Route(s) | Source owner/evidence | HTTP/browser result | Classification | Notes and priority |
| --- | --- | --- | --- | --- |
| `/` | `app/[[...path]]/page.tsx` root redirect | HTTP 307 to `/bn` | Route rendering verified; specific redirect verified | Intentional Bengali default; P3 documentation/SEO note |
| `/bn`, `/en` | `Storefront.tsx`, `slug === ""` | HTTP 200; localized h1; no browser errors | Route rendering verified; specific interaction verified | Supplied Playwright verifies homepage navigation into a product, weight selection, add-to-bag, language switch, and bag contents in English flow; Concept A implementation is preserved |
| `/bn/shop`, `/en/shop` | `slug === "shop"` catalogue branch | HTTP 200; localized catalogue headings | Route rendering verified; interaction not yet tested | Search/filter/sort interactions are not all independently covered |
| `/bn/search`, `/en/search` | `slug === "search"` catalogue branch | HTTP 200; localized catalogue headings | Route rendering verified; interaction not yet tested | Search input exists, but entering a query and asserting results was not performed |
| `/bn/wishlist`, `/en/wishlist` | catalogue branch plus local wishlist | HTTP 200; localized headings | Route rendering verified; interaction not yet tested | Wishlist add/remove, persistence, and empty-state behavior were not browser-tested |
| `/bn/cart`, `/en/cart` | `bag` branch in `Storefront.tsx` | HTTP 200; empty bag h2 and CTA | Route rendering verified; interaction not yet tested | The supplied E2E verifies the homepage cart drawer after adding a product, not the full `/cart` page quantity/weight/remove workflow |
| `/bn/checkout`, `/en/checkout` | `Checkout.tsx` | HTTP 200; empty-cart state when no cart | Route rendering verified; specific interaction verified (English only); Bengali interaction not yet tested | English guest COD form, order submission, private reference, and confirmation passed supplied Playwright; Bengali checkout form and validation remain untested |
| `/bn/tracking`, `/en/tracking` | `Tracking.tsx` | HTTP 200; localized tracking form | Route rendering verified; specific API interaction verified; browser interaction not yet tested | Invalid-token and successful tracking are API-tested; browser form success path was not exercised |
| `/bn/account`, `/en/account` | `Account.tsx` | HTTP 200; account/login shell | Route rendering verified; interaction not yet tested | Authenticated account, saved addresses, reviews, sign-out, and order history were not browser-verified |
| `/bn/login`, `/en/login` | `Account.tsx` | HTTP 200; sign-in form | Route rendering verified; interaction not yet tested | Login API is covered indirectly by API tests; browser authentication was not performed |
| `/bn/register`, `/en/register` | `Account.tsx` | HTTP 200; **sign-in form initially**, not registration form | Observed functional defect; route rendering verified | The component defaults `register` to `false` and does not derive it from `slug`; a user must click “Create an account”. P1 repair: initialize mode from route or make `/register` explicit while preserving the toggle |
| `/bn/about`, `/en/about` | static content branch | HTTP 200; localized content and image | Route rendering verified; functionality incomplete | Seeded copy is development/draft content; owner must verify claims and image |
| `/bn/contact`, `/en/contact` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Contact values are seed/demo values pending owner verification |
| `/bn/faq`, `/en/faq` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Content is editable text, not structured/manageable FAQ entries; P2 product gap |
| `/bn/shipping`, `/en/shipping` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded policy is explicitly a draft; delivery zones and final policy are pending |
| `/bn/returns`, `/en/returns` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded policy is explicitly a draft |
| `/bn/privacy`, `/en/privacy` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded privacy text requires legal/owner review and retention implementation |
| `/bn/terms`, `/en/terms` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded terms are explicitly a draft |
| `/bn/products/patali`, `/en/products/patali` | product existence check plus `Product.tsx` | HTTP 200; localized detail | Route rendering verified; specific interaction verified (English only) | Supplied Playwright verifies English product navigation, weight selection, quantity, and add-to-cart; Bengali detail interaction is not tested. Product image notice is too generic for merchant images (P2, see media plan) |
| `/bn/products/<unknown>`, `/en/products/<unknown>` | server `notFound()` | HTTP 404; not-found page | Route rendering verified; specific 404 behavior verified | Correct missing-product behavior |
| `/bn/category/jaggery`, `/en/category/jaggery`, `/bn/category/mango`, `/en/category/mango` | category filter in `Storefront.tsx` | HTTP 200; localized catalogue | Route rendering verified; interaction not yet tested | Seasonal availability is data-driven; category-specific filter and empty/available states need focused assertions |
| `/bn/category/<unknown>`, `/en/category/<unknown>` | route only checks `startsWith("category/")` | HTTP 200 with an empty catalogue view | Observed functional defect; route rendering verified | Unknown category is indistinguishable from an empty valid category. P1/P2 decision: return 404 or show an explicit no-such-category state; do not infer category validity from pathname |
| `/admin` | `page.tsx` special case and `Admin.tsx` | HTTP 200; unauthenticated staff login visible | Route rendering verified; specific interaction verified | Supplied Playwright verifies the unauthenticated access gate; authenticated role workflows are not browser-verified |
| `/admin/<anything>` | `path[0] === "admin"` special case | HTTP 200; same admin login | Observed functional defect; route rendering verified | Unknown admin subroutes are silently accepted. P2: reject unsupported subpaths or deliberately document one admin entry route |
| `/robots.txt` | `app/robots.ts` | HTTP 200 | Route rendering verified | Indexing is disabled by current metadata/robots policy |
| any other non-localized public path | `page.tsx` validation and `notFound()` | HTTP 404 | Route rendering verified; specific 404 behavior verified | `/not-a-route` returned 404 |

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

No broken href was observed in the smoke sweep. This verifies destination
responses, not the complete interaction contract of each link target. Admin tab
deep links do not exist, so browser refresh cannot preserve a selected admin
section.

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

The route sweep's HTTP 200 status and initial DOM snapshot must not be read as
proof that search, wishlist, cart editing, account flows, login, tracking
forms, or Bengali checkout work end to end. Those routes are explicitly
classified above as interaction-not-tested unless the evidence names a
specific passing interaction.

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
