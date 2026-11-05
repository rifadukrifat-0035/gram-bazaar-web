# Route Acceptance Matrix

## R1.1 repair status

The three R0 routing defects were repaired on branch
`fix/r1-route-stabilization` in the root application:

- `/bn/register` and `/en/register` now start in registration mode, while
  login routes start in login mode and the existing toggle remains available.
- Category identifiers are checked against the loaded catalogue categories.
  Unknown categories return 404; valid categories with no products still
  render.
- Only `/admin` is accepted by the current admin entry route. Unsupported
  `/admin/*` paths return 404.

R1.1 verification used the root application with a disposable local PGlite
database, not the separate `hosting-preview/` application or its hosted
deployment. The isolated browser server was started with a temporary process
environment override so the repository's owner database URL was not used.

Evidence added:

- Node route-contract tests cover valid/empty categories, unknown categories,
  valid/unknown products, and invalid admin subpaths.
- Chromium Playwright coverage verifies Bengali registration initial mode,
  English registration initial mode, the registration-to-login toggle,
  English login default, unknown category/product/admin HTTP 404 responses,
  the existing English COD checkout, and the existing admin gate.
- The full Playwright matrix passed on desktop and mobile.

## R1.2A shopper-flow verification

The isolated E2E harness now uses a fresh PGlite database under a unique
temporary `gram-bazaar-e2e-*` directory, a fixed loopback target at
`127.0.0.1:4173`, and `reuseExistingServer: false`. The server wrapper
explicitly marks isolated mode, rejects database URLs other than its test
sentinel, and removes only its own temporary directory. It does not read the
owner's database for test writes or target hosted preview/public URLs.

Verified browser interactions:

- Bengali and English shop/catalogue navigation, product detail navigation,
  search filtering, category filtering, price sorting, and available-only
  filtering using seeded demo products.
- Valid empty search results render with zero product cards; no dedicated
  explanatory message is currently shown.
- Bengali wishlist add/remove, localized wishlist page, zero-card empty state, and
  refresh persistence through browser local storage.
- Cart package-weight selection, quantity changes, subtotal, removal, empty
  state, full-cart navigation, language-aware storage, and refresh persistence.
- Bengali guest COD required fields, summary, test-only order submission,
  confirmation, and private tracking token.
- Existing English guest COD checkout remains covered.

R1.2B adds desktop/mobile browser coverage for disposable customer
registration/login/logout, session persistence, validation, saved addresses,
account order history, private tracking success/failure, and customer access
boundaries. Full admin workflows remain for R1.2C. The empty search result
currently has no dedicated explanatory message; the test verifies the safe
zero-card state and this remains a small UX follow-up rather than a commerce
defect.

## R1.2C admin-flow verification

The isolated browser suite now exercises synthetic owner authentication,
disposable order transitions through delivery, invoice printing, CSV export,
product creation, raster image upload and assignment, customer notes,
analytics, CMS settings, logout, and inventory/orders staff role-scoped
navigation on desktop and mobile. COD payment controls and courier-detail
editing remain covered by API/unit tests and are explicitly not claimed as
browser-verified.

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
| `/bn/register`, `/en/register` | `Account.tsx` with route-aware initial mode | HTTP 200; Bengali/English registration forms initially; toggle to login verified | Specific interaction verified | R1.1 repaired the initial-mode defect without changing authentication API/session behavior |
| `/bn/about`, `/en/about` | static content branch | HTTP 200; localized content and image | Route rendering verified; functionality incomplete | Seeded copy is development/draft content; owner must verify claims and image |
| `/bn/contact`, `/en/contact` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Contact values are seed/demo values pending owner verification |
| `/bn/faq`, `/en/faq` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Content is editable text, not structured/manageable FAQ entries; P2 product gap |
| `/bn/shipping`, `/en/shipping` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded policy is explicitly a draft; delivery zones and final policy are pending |
| `/bn/returns`, `/en/returns` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded policy is explicitly a draft |
| `/bn/privacy`, `/en/privacy` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded privacy text requires legal/owner review and retention implementation |
| `/bn/terms`, `/en/terms` | static content branch | HTTP 200 | Route rendering verified; functionality incomplete | Seeded terms are explicitly a draft |
| `/bn/products/patali`, `/en/products/patali` | product existence check plus `Product.tsx` | HTTP 200; localized detail | Route rendering verified; specific interaction verified (English only) | Supplied Playwright verifies English product navigation, weight selection, quantity, and add-to-cart; Bengali detail interaction is not tested. Product image notice is too generic for merchant images (P2, see media plan) |
| `/bn/products/<unknown>`, `/en/products/<unknown>` | server `notFound()` | HTTP 404; not-found page | Route rendering verified; specific 404 behavior verified | Correct missing-product behavior; R1.1 route-contract and browser coverage retained |
| `/bn/category/jaggery`, `/en/category/jaggery`, `/bn/category/mango`, `/en/category/mango` | category filter in `Storefront.tsx` | HTTP 200; localized catalogue | Route rendering verified; interaction not yet tested | Seasonal availability is data-driven; category-specific filter and empty/available states need focused assertions |
| `/bn/category/<unknown>`, `/en/category/<unknown>` | `page.tsx` validates against `initial.categories` | HTTP 404; not-found page; valid empty category remains renderable | Specific 404 behavior verified | R1.1 repaired the unknown-category defect without changing catalogue filtering or data |
| `/admin` | `page.tsx` exact admin entry plus `Admin.tsx` | HTTP 200; unauthenticated staff login visible | Route rendering verified; specific interaction verified | Supplied and R1.1 Playwright coverage verifies the unauthenticated access gate; authenticated role workflows are not browser-verified |
| `/admin/<anything>` | `page.tsx` exact path guard | HTTP 404; not-found page | Specific 404 behavior verified | R1.1 repaired unsupported admin subroutes; no new admin routes were introduced |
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
- R1.1 route contracts for registration mode, valid/empty/unknown categories,
  valid/unknown products, and `/admin` versus `/admin/*`.
- English guest COD checkout, private order reference, language switch with
  cart, viewport fit, and unauthenticated admin gate in the supplied six
  desktop/mobile Playwright tests, plus the two new R1.1 route tests, each on
  desktop and mobile.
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
| Done | `/register` opens sign-in mode | R0 browser sweep; repaired `Account.tsx` route-aware initial mode; R1.1 Bengali/English Playwright coverage | Keep initial mode derived from route while preserving the toggle | Passed in R1.1 Playwright; API/session contract unchanged |
| Done | Unknown category returns empty 200 | R0 browser sweep; repaired catalogue-backed validation in `page.tsx`; R1.1 route-contract and browser coverage | Keep unknown-category 404 separate from valid empty-category rendering | Passed for valid, empty, and unknown category cases |
| Done | `/admin/*` silently maps to admin root | R0 browser sweep; repaired exact-path guard in `page.tsx`; R1.1 browser coverage | Preserve `/admin` gate and reject unsupported subpaths | Passed for `/admin` and `/admin/unknown` |
| P2 | Merchant image can be labeled demo or “actual merchandise may differ” | `Storefront.tsx` product-card heuristic and `Product.tsx` static note | Centralize image provenance metadata/labels without changing stored paths | Demo assets, uploaded media, HTTPS URL, CMS image acceptance |
| P2 | CMS/FAQ/policy content is free-form and draft | `Admin.tsx` settings form, seeded content, Operations docs | Add preview/field guidance and typed validation incrementally; preserve JSON keys | Owner CMS browser test and backward-compatible settings test |
| P2 | Authenticated admin workflows lack browser coverage | `Admin.tsx` and API exist; no owner credentials in R0 | Add disposable owner fixture and role-specific Playwright project | Owner/admin/orders/inventory matrix |
| P3 | Admin tabs are not addressable/deep-linkable | `Admin.tsx` local `tab` state | Add query/hash state only after role and refresh behavior are specified | Refresh/deep-link tests |
| P3 | Metadata always uses generic section strings and indexing is disabled | `page.tsx` metadata | Perform SEO decision and localized metadata audit after content approval | Metadata/canonical/robots checks |

## 5. R0 decisions needing owner approval

- Should the repaired unknown-category behavior remain a hard 404, or should a
  future product decision introduce a distinct collection-not-found page?
- Should the repaired `/register` initial mode retain the current toggle
  wording, or should the account entry points be made more explicit?
- Should admin remain a single non-deep-linkable workspace, or should tabs be
  URL-addressable?
- Which policy, contact, social, and product claims are approved for
  publication?
- Which browser role fixtures may be used for future acceptance tests?

## 6. Phased acceptance checklist

- [x] Repair the three R0 route findings and record their evidence.
- [x] Add route contract tests for valid/unknown products, valid/empty/unknown
  categories, `/register`, and `/admin/*`.
- [ ] Owner approves the remaining P2 route backlog and expected semantics.
- [ ] Add Bengali and English browser tests for every customer route group.
- [ ] Add authenticated disposable fixtures for each staff role.
- [ ] Add interaction coverage for search, wishlist, cart edits, tracking,
  account addresses/reviews, admin CMS/media, CSV and print.
- [ ] Add desktop/mobile viewport checks and reduced-motion/accessibility
  checks.
- [ ] Re-run unit, typecheck, lint, build, route smoke and Playwright after
  each isolated repair PR.
