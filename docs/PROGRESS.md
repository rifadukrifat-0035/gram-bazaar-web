# Implementation report and acceptance checklist

Status: **working codebase with tested commerce APIs and focused browser acceptance; incomplete production release**.

## R4 premium editorial milestone — 2026-11-05

Implemented R4A–F on `feat/r4-rajshahi-harvest-editorial`, based on merged R3
`a181484412be226b3983ef35246fed0730790ff2`. The root storefront and business
workspace now share the Rajshahi Harvest Editorial presentation, local licensed
brand fonts, responsive media framing, restrained motion and accessible drawer
behavior. CMS imagery, gallery persistence, commerce APIs and business rules
remain authoritative and unchanged.

Package delivery: A foundations/motion; B homepage/story/collections/navigation;
C catalogue/cards/product/gallery; D bag/checkout/customer/support pages;
E role-aware admin/product/media/CMS/business workspace; F local fonts,
cross-page integration, two internal review/fix passes and final audit.
See [R4_REVIEW.md](R4_REVIEW.md) for defects, corrections, browser scope and
limitations; [r4-evidence](r4-evidence/README.md) holds representative actual
before/after captures and measured resource evidence.

| Final quality gate | Actual result after the last R4 correction |
| --- | --- |
| `npm test` | 52 passed; 0 failed/skipped |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Passed; Next.js 16.4.3 |
| `CHROMIUM_PATH=/usr/bin/chromium NEXT_TELEMETRY_DISABLED=1 npm run test:e2e` | 58 passed; 0 failed; six intentional width/project skips; 3.6 minutes; no retries |
| `git diff --check` | Passed |

Each browser project passed 29 cases. All six requested widths executed in both
languages; skips only prevent duplicate width allocation to the other input
project. Measured cold local Bengali samples: 200,233 encoded script bytes,
286,432 font bytes, zero external font requests and zero running animations with
reduced motion. Short observed layout-shift samples were 0.001032 desktop and
0 mobile; these are not field Core Web Vitals or Lighthouse results.

All mutating checks ran on isolated disposable PGlite. No production Supabase,
real customer data or production setup was used. Existing source API/schema,
authentication, stock/order/payment rules, dependencies, hosting-preview/ and
design-studies/ were not modified. No merge, deployment or production migration.

This is ready only for independent review after the final gates recorded above;
it does not complete production acceptance or R5/R6. Earlier sections below
remain historical records. R3 supersedes older gallery/CMS deferrals; R4 supersedes
the earlier self-hosted-font and visual-review deferrals only. Production auth,
provider integration, real photography, approved legal/policy content, full
cross-browser/assistive-technology/field performance, PostgreSQL stress/restore,
privacy/security and the original remaining roadmap retain their scope.

## Final R3A–F integrated verification

The requested functional R3 workflow is implemented and verified in isolated
development: upload/preview, newest-first media reuse, primary/gallery selection,
translated alt text/order, explicit product save/reload, Bengali/English gallery
switching, guided CMS replacement/rendering, stale CMS rejection and reconciliation.
Earlier gallery deferrals and last-writer-wins limitations below are historical.
This is **not** a production-ready website or production migration approval.

| Final command | Actual result |
| --- | --- |
| `npm test` | 52 passed, 0 failed/skipped |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Passed, Next.js 16.4.3 |
| `CHROMIUM_PATH=/usr/bin/chromium NEXT_TELEMETRY_DISABLED=1 npm run test:e2e` | 36 passed, 0 failed/skipped; desktop Chromium + Pixel 7; about 1 minute |
| `node scripts/verify-r3-postgres.mjs` | PostgreSQL 17.11 fresh/repeated migrations, data preservation, chronology/keysets/metadata/index capability and two-session lock/snapshot checks passed |
| `git diff --check e0fe2a0be246c1d0b4ec38fe05f1b446895454a0 HEAD` | Passed |

The final consolidated run passed without retries. Focused development runs
caught two TypeScript issues: productField's expanded array return type and an
unannotated snapshot-aware test helper; corrected before final verification.
No failing assertion, authorization or production rate limit was disabled.
The E2E-only admin fixture supplies independent owner/admin sessions and keeps
the expanded suite within existing per-user login limits.

Database-mutating tests used disposable PGlite or a new network-disabled Docker
PostgreSQL container. The executable E2E guard rejected fake remote database URLs
and unsafe paths before opening a connection. Production variables were absent;
no real Supabase/PostgreSQL connection, credentials, media or business data were
used. Each PostgreSQL container was removed. Docker image TLS/checksum validation
and cloud network policy were preserved. No source/dependency changes were made
in hosting-preview or design-studies; no new application dependencies/provider.

Covered regressions include COD/cart/checkout, customers/sessions, role checks,
pricing/stock/reservations/order state/tracking, media upload restrictions, R3A/B/C
previews/copy/select/CMS preservation, keyboard access, reduced-motion and mobile
image framing. Index tests verify an available indexed path, not production load
performance. PostgreSQL checks exercise SQL/migrations/locking; the application
pg.Pool driver path, hosted permissions/RLS and target production deployment remain
pending independent validation/approval. Image re-encoding, full accessibility,
performance, production security and all R4/R5/R6 work remain in scope.

## R3F chronology and final integration (current)

- [x] Newest-first composite keyset with ID tie-break and null dates last.
- [x] Strict/versioned cursor preserves PostgreSQL microseconds; safe limits and
  index-backed seek expression. Additive repeatable index migration 005.
- [x] 52 unit/API tests, typecheck, lint, build and 6 gallery/library browser
  cases passed in focused verification. Expanded gallery cases exercise the
  complete product/media/CMS workflow, reduced motion and stale CMS rejection.
- [x] E2E guard executed against fake remote URLs and unsafe directories: rejected
  before connection. Safe sentinel/owned temporary directory succeeded.
- [x] Isolated PostgreSQL 17.11 SQL checks passed via the optional reproducible
  Docker script: fresh/repeat migrations, gallery/legacy data, chronological
  keysets/byte metadata/index capability and two-session CMS lock semantics.
  No production database was touched; the test container was removed.
- [ ] Hosted database, application pg.Pool integration, target-version/permission
  and production-scale/deployment validation remain separate production gates.

Native PostgreSQL tools were absent, but a managed disposable Docker instance was
available. Its successful SQL checks supersede earlier pending PostgreSQL notes
for the tested migration/query/lock scope only. R4/R5/R6 requirements remain.

## R3E CMS optimistic concurrency (current)

- [x] Expected snapshot mandatory on every content-settings write; atomic JSONB
  comparison under the existing row lock, HTTP 409 on stale saves, 400 if missing.
- [x] Conflict preserves local drafts; confirmed reload/reconciliation replaces
  stale content only on explicit approval. No automatic merge/overwrite.
- [x] All known CMS callers updated; shipping contract unchanged. Added an
  isolated E2E admin fixture to verify independent owner/admin sessions without
  weakening login limits or using production credentials.
- [x] 48 unit/API tests, typecheck, lint and build passed; focused CMS/image
  browser run passed 4 cases; final reload guard rerun passed 2 cases.
  The first typecheck caught an unannotated recursive test helper; corrected.

R3E supersedes historical last-writer-wins limitations below. PostgreSQL
transaction compatibility remains pending isolated PostgreSQL validation.

## R3D durable galleries (current)

- [x] Repeatable additive gallery column; primary images and existing data preserved.
- [x] Eight ordered additional images, safe references, duplicate/primary exclusion,
  translated bounded alt text, owner/admin edits and inventory omission safety.
- [x] Explicit admin saves, media reuse, reorder/remove-reference controls,
  reload persistence and localized customer thumbnail/zoom/error behavior.
- [x] Focused checks: 47 unit/API tests, typecheck, lint, build and 4 gallery/R3A
  desktop/mobile browser cases passed. The first typecheck/build caught the
  productField helper's new array return type; it was corrected before the pass.
- [ ] PostgreSQL and production migration validation: pending; no PostgreSQL
  executable is installed. Tests ran only against disposable PGlite.

Earlier R3B/R3C gallery deferrals below are historical and superseded by R3D.
See R3D_GALLERY_PROPOSAL.md for implemented contracts and non-destructive rollback.

## R3B + R3C consolidated audit

Final integrated run on the implementation code: **all mandatory gates passed**.

| Command | Actual result |
| --- | --- |
| `npm test` | 40 passed, 0 failed/skipped |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `NEXT_TELEMETRY_DISABLED=1 npm run build` | Passed; Next.js 16.4.3 |
| `CHROMIUM_PATH=/usr/bin/chromium NEXT_TELEMETRY_DISABLED=1 npm run test:e2e` | 32 passed, 0 failed/skipped; desktop Chromium and mobile Pixel 7; 58.2s |
| `git diff --check e26ae5a5670b79c9b342b640998c35f4c5bd2f58 HEAD` | Passed |

The consolidated audit passed on its first full run; focused runs previously
caught and fixed query typing and test-selector issues described below. R3C also
needed an explicit type narrowing for the existing shipping/content union.
R3B's first focused browser run had 4 passes / 2 selector failures; the rerun
passed all 6. R3C's first focused browser run had 2 wrapped-label selector
timeouts; its rerun passed both. No failing assertions were disabled. The existing
CMS regression assertion was scoped to its original success message because
image previews now add their own live status regions.

All database mutations used newly allocated temporary PGlite directories; browser
servers reject production database URLs and delete their own disposable data on
exit. No production credentials were present/required. The normal execution
permission flow was used for cloud sandbox subprocess/local browser limitations;
network policy, CA verification and permissions were not weakened.

Coverage includes authorization, byte metadata/pagination, no-blob responses,
copy/select/save/reload, delayed/broken previews, failed upload/reference safety,
CMS full-record preservation and failure recovery, translated storefront images,
keyboard/320/360/390px preview framing, reduced-motion CMS rendering, and existing
cart, checkout, customer, order and inventory regressions. This is not a full
WCAG/screen-reader, PostgreSQL, production load or image-processing audit.

## R3C guided CMS image management

- [x] Hero, mango collection and story image editors reuse saved-reference,
  upload, library selection, loading/success/failure and preview controls.
- [x] Full JSON content draft preserves unrelated and unknown keys. Explicit
  unsaved state, save/retry and reload semantics; upload/select alone never save.
- [x] Newly changed unsafe image references rejected on client and server;
  unchanged legacy values remain compatible. Existing image paths remain
  authoritative. Storefront uses shared conservative bilingual provenance.
- [x] Focused tests: 40 unit/API tests and 2 desktop/mobile CMS cases passed,
  plus typecheck, lint and production build. An initial wrapped-textarea label
  selector timeout was corrected by selecting the textbox's accessible name.
- [ ] Durable multi-image product galleries: **INCOMPLETE**. A schema/product
  API extension requires approval; [R3D_GALLERY_PROPOSAL.md](R3D_GALLERY_PROPOSAL.md)
  specifies the bounded additive design, precise files, tests and rollback.

R3 is not entirely complete. Galleries, production image processing and remaining
original requirements are not waived. R4 remains the complete premium Concept A
experience; R5/R6 retain advanced commerce, integrations, automation, security,
performance, PostgreSQL/concurrency, SEO, CI/CD, deployment and final README work.

## R3B secure admin media library

- [x] Owner/admin metadata listing with server-side role checks, bounded
  primary-key keyset pagination, timestamps, decoded byte counts and existing URLs.
- [x] Responsive inline library with thumbnails, copy/select actions, pagination,
  retry/empty/loading/error feedback and focus return after selection.
- [x] Product picker reuses existing media without re-upload or automatic save;
  saved reference persists after reload. Existing upload/serving contracts remain.
- [x] Focused verification: 36 unit/API tests, typecheck, lint and build passed;
  6 desktop/mobile R3B and R3A browser cases passed. An initial missing query
  result type and an alert selector collision with Next's route announcer were
  corrected before the passing runs. No assertions were disabled.

No schemas, migrations, dependencies, media deletions or production data changes.

## R3A product image previews and provenance

Implemented in the root application only:

- Admin product editing previews the saved reference on open, manual public paths
  and HTTPS URLs, locally selected PNG/JPEG/WebP files during upload, and the
  returned media URL. Loading, decoded-image success and error states use live
  status text; previewing or uploading alone does not save the product.
- Failed uploads preserve the existing draft reference. Uploads retain the
  2,000,000-byte limit and existing signature-checked API. Saving is blocked while
  an upload is pending; stale results cannot update a closed/replaced editor.
  Temporary object URLs are revoked. Remote previews are browser-only and send
  no referrer; unsupported schemes, protocol-relative URLs and URL credentials
  are rejected for preview without changing the saved API contract.
- Product details and cards share conservative Bengali/English labels: known
  local demo assets are “Demo image.”, existing `/api/media/<id>` references are
  “Uploaded image.”, and other references are “Content image.” These are
  presentation hints, not assertions of authentic merchandise photography.
- Focused tests cover actual image decoding, delayed loading, missing/invalid
  references, local file preview, invalid MIME/size/signature rejection, failed
  upload preservation, unsaved edits, successful upload, manual-reference saves,
  reopen/reload persistence, keyboard access, and 320/360/390px preview framing.
  Labels are exercised in Bengali and English on desktop and mobile.

R3A validation: `npm test` passed 31 individual tests; typecheck, lint,
production build and `git diff --check` passed. The final isolated Playwright
run passed all 26 tests. An earlier run passed 24 and failed two wishlist
selectors because the new fixture reused a seeded Bengali name; unique fixture
names fixed that collision without weakening existing assertions. The initial
build also caught and was rerun successfully after correcting client-directive
ordering. Build, Node tests and browsers used the supported execution permission
flow because the sandbox affects subprocess output and local networking.

No database/schema, API, dependency, authentication, commerce, CMS setting,
`hosting-preview/`, or `design-studies/` changes. Galleries and CMS image pickers
remain deferred. Existing admin UI stays English; customer labels are bilingual.

## R2 architecture modernization

- [x] R2A shared presentation types and pure formatting helpers extracted with backward-compatible exports.
- [x] R2B storefront header and product-card presentation extracted without changing cart, wishlist, route, CSS or API ownership.
- [x] R2C admin login and role-scoped sidebar extracted without changing authorization, API payloads or admin state ownership.
- [ ] Further extraction of admin product/order/customer/settings views remains deferred until it can be done without broad state or contract changes.

R2 is a behavior-preserving structural milestone, not completion of the
premium visual, media, automation or production roadmap. `Storefront.tsx` and
`Admin.tsx` remain client orchestration shells; browser and server
authorization are unchanged. The R2 package commits are `33e11d3`, `fced4d2`,
and `df31f51`.

### R2 consolidated audit

- [x] `npm test` — 29 passing Node unit/API tests.
- [x] `npm run typecheck` — passed.
- [x] `npm run lint` — passed after creating the ignored `test-results/`
  directory expected by the existing ESLint glob.
- [x] `npm run build` — passed with Next.js production compilation.
- [x] `npm run test:e2e` — 24 passing Playwright tests across desktop and
  mobile on the final run. One earlier full-suite run had a transient mobile
  admin timeout; the focused admin rerun and subsequent full rerun passed.
- [x] `git diff --check` — passed.

## Completed in code and tested at domain/API level

- [x] Next.js, React, TypeScript, custom responsive design system and original placeholder artwork.
- [x] Local PGlite setup, PostgreSQL driver path, SQL migration and demo seeds.
- [x] Public catalogue, categories and bilingual data fields; server rendering added.
- [x] Exact money and weight calculations, delivery base/additional-weight fees.
- [x] Guest COD order creation with immutable snapshots.
- [x] Atomic shared-stock reservation, anti-overselling and duplicate-request protection.
- [x] Stock release on cancellation, consumption on dispatch, no blind restock on returns.
- [x] Registration/login/session/logout APIs, role enforcement and private-token tracking.
- [x] Admin product, stock, category, content and shipping APIs.
- [x] Raster media upload and serving with signature/size checks; SVG/HTML rejected.
- [x] Order status history, manual shipment details, separate COD state and audit records.
- [x] Consent-based anonymous analytics storage and actual aggregate queries.
- [x] Explicitly unavailable external integration contracts; no simulated provider success.
- [x] Setup, owner-operation, architecture and deployment documentation.

## Implemented UI; browser acceptance status

- [ ] Bilingual homepage, category/catalogue search, sorting, availability filter, detail/zoom, cart drawer/page, wishlist, plus/minus controls and checkout.
- [x] Language switch preserves local cart and session checkout draft; saved address records and customer order history UI.
- [x] Customer registration/login/logout, session persistence, validation, private tracking and invalid-token behavior on desktop and mobile.
- [x] Owner sign-in, product editing/upload, stock controls, orders, CMS, financial summaries and analytics charts (desktop/mobile browser coverage; payment controls remain API verified).
- [x] CSV export and print invoice browser actions; keyboard/mobile/reduced-motion behavior remains pending.

These are real components backed by APIs. The isolated production-build Playwright suite verifies the listed customer/account/tracking and focused admin workflows on desktop and mobile using disposable records. This does not constitute complete feature acceptance: generated CSV contents and invoice output were not fully validated, and COD settlement controls plus courier-detail editing remain browser-unverified. The local preview was stopped and is not a persistent user-facing URL.

## Test results

`npm test`: 29 passing tests:

1. Integer money and half-kilogram arithmetic.
2. Weight-based shipping, disabled delivery methods.
3. Bangladeshi mobile format normalization.
4. Salted password verification.
5. Order-state transition constraints.
6. Authoritative server prices and idempotent retry.
7. Competing orders cannot oversell shared stock.
8. Duplicate product lines cannot evade stock limits.
9. Dispatch/return inventory behavior and unpaid COD invariant.
10. Invalid weights and seasonal products rejected.
11. Unauthenticated admin and cross-origin mutation rejection.
12. Guest private tracking token, no exposed customer PII.
13. Registration, HttpOnly cookie, session revocation and customer-role denial.
14. Protected raster upload, HTML/SVG rejection and byte-for-byte image serving.
15. Origin validation and proxy-header rejection.
16. Route contracts and catalogue validation.
17. Customer session, role, cart and review authorization behavior.
18. Delivery quote validation and independent district rates.

Tests use a temporary isolated PGlite database and call actual route handlers, not an HTTP server. The Playwright suite uses a separately created disposable isolated PGlite database and passed 24 tests across desktop and mobile. Typecheck, ESLint and the Next.js production build also passed. These results do not prove PostgreSQL multi-connection behavior, generated CSV contents, printed invoice output, keyboard/accessibility behavior, or complete feature acceptance. No Lighthouse or WCAG audit was completed.

## Remaining before production acceptance

- [ ] Browser-verify COD payment controls and courier-detail editing; current API/unit coverage preserves their authorization and state invariants.
- [ ] Run PostgreSQL-specific integration/concurrency tests, stress tests and backup restoration exercise.
- [ ] Integrate maintained production authentication, recovery/verification, MFA, staff provisioning/revocation and session management.
- [ ] Implement complete bilingual status/error translation; current order state names and several validation errors remain English.
- [ ] Accurate dependent district/upazila dataset, geography-based delivery zones, courier coverage and perishable-package restrictions. Current form uses eight divisions plus manual district/upazila.
- [ ] Multi-image galleries, image decoding/re-encoding/optimization, real merchandise photography and seasonal hero imagery editing.
- [ ] Per-variant separately packaged inventory, configurable order minimum/maximum/steps and explicit preorders. Current implementation is bulk grams with allowed package weights and bounded line quantities.
- [ ] Reservation expiry policy for stale COD requests, richer damaged/returned inventory workflows, scheduled stock visibility.
- [ ] Password reset delivery, saved-address checkout selection, server-side cart merge, reorder and notification preference UI.
- [ ] Full customer management/notes, pagination beyond the 500-order API cap, date/product/category report filters and complete expense/refund accounting.
- [ ] Dedicated notification outbox/retries, provider webhooks/idempotency and real courier/payment/email/SMS integrations once credentials are supplied.
- [ ] Privacy retention enforcement, image/request abuse hardening, CSP strategy and security review.
- [ ] Verified product metadata, official policy text, storefront social links and business information.
- [ ] Production sitemap/structured product data, correct canonical origin, indexing decision and multilingual SEO audit.
- [ ] Real mobile keyboard/accessibility/performance checks, asset optimization and self-hosted licensed fonts.
- [ ] GitHub remote/CI and authorized hosting/deployment.

Optional wishlist exists locally. Coupons, reviews and stock-notification signup were not added; no fake reviews, urgency or ratings appear. This report intentionally does not mark the user's complete 34-section production specification as finished.

## R5 implementation in progress

Verified merged R4 base `bfb11a3993ba7cfd05f31e7e59e249a3339cc4e8`.
R5A is implemented and package-verified: 59 unit/API tests, typecheck, lint,
build and 18 focused R5A/R4 browser checks passed; the corrected existing
commerce/R5A run passed 30 checks. R5B–F remain in progress/not implemented. See R5_ACCEPTANCE_MATRIX.md and R5_REVIEW.md for precise status,
cart policy, defects and test evidence. Baseline passed 52 unit/API and 58 browser
tests (six intentional width/project skips), typecheck, lint and build. No R5
production readiness, migration, external provider activation or merge is claimed.

R5B package-verified: 66 unit/API tests and 14 focused inventory/shopping/gallery
browser checks passed, with typecheck/lint/build. Migration 007 retains legacy
quantity defaults and separates quarantine. Preorders and automatic COD expiry
remain OFF. Inventory adjustments require explanations and preserve reservations.


### Historical R5 execution-limit checkpoint — capacity subsequently restored

R5A is committed and confirmed pushed at
`fd6d468591622181c61cdb5a2a1fb6582fe56167`.
R5B is committed locally at `a8e7c4ec408ffee321bfce67ba151950d29d0566`;
its remote publication has not been confirmed. R5C source remains uncommitted:
72 unit/API tests passed, but its final browser command was not executed because
automatic approval review reached the usage limit. Current C static/build outcome
is not claimed without its missing process result. R5D–F and the consolidated
reviews/final audit are unfinished. No merge, deployment, production migration,
real notification, payment or courier booking occurred.

See R5_CONTINUATION.md and the verified complete patch/bundle artifacts. Restore
approval-review capacity before resuming the blocked validation/publication work;
do not bypass the approval mechanism. R5 is not ready for independent acceptance.


R5C package acceptance after resumed capacity: **72 unit/API tests**, typecheck,
lint, build and **32/32** delivery/inventory/storefront browser checks passed.
Merchant zones and optional product restrictions use shared exact quotes; manual
shipment events preserve separate order/COD states and private notes/costs. Live
Pathao/Steadfast contracts remain unverified/disabled after proxy CONNECT 403;
manual geography remains nonblocking. See R5_PROVIDERS.md. R5D–F are not complete.

R5D implementation: durable notification outbox and internal center are integrated. External sending remains disabled; only isolated tests inject fake providers. Unit/API 79/79, typecheck, lint and build passed. Browser verification rerun is in progress; R5E/F remain pending at this checkpoint.
R5D accepted: corrected desktop/mobile browser checks 2/2 passed. No external messages were sent. R5E is next.

R5E accepted: bounded server order/customer history, financial SQL aggregates, private cost breakdown snapshots, PII-minimized filtered CSV, actual invoice and SQL consent analytics. 87 unit/API tests passed; typecheck/lint/build passed; 34 R4/storefront browser regressions and two final financial journeys passed. R5F integrated acceptance and consolidated review remain next.

R5F integration: two consolidated self-reviews corrected payment-refund revenue exclusion, delayed-language previews, unsaved customer-note paging and narrow operational filter layout. 89 unit/API tests and static/build gates passed; corrected focused browser run 8/8 passed at all six required widths in desktop/mobile Chromium. PostgreSQL 17.11 SQL/multi-connection checks passed in a temporary network-disabled container. Full final browser regression is running; no production service was contacted.
R5F final targeted fix: Dhaka reporting and analytics windows now use explicit timestamp conversion and fixed hours, verified under a DST-observing database timezone. Physical delivered counts remain distinct from refund-excluded financial value. Release unit/API 90/90 and typecheck/lint/build passed. Added integrated merchant failed-delivery/return/quarantine/event/cost/audit acceptance. Full browser release run is pending completion at this entry.

## R5 final acceptance

R5A–F are implemented and accepted within the documented provider/policy boundaries. Final corrected source passed 90/90 unit/API tests, typecheck, lint, build, git diff --check, and 84 browser cases with six intentional duplicate viewport/project skips (5.2m). PostgreSQL 17.11 fresh/repeated/legacy, independent worker/reservation locking, keysets and DST-independent Dhaka SQL checks passed in the owned network-disabled disposable container. Both shopper hub COD/reorder and merchant failed-delivery/return/quarantine/notification/cost/audit journeys passed on desktop/mobile Chromium.

73 changed files match the exact inventory; protected design/source trees and dependency manifests are unchanged. No further R5 feature work is pending. Live courier/email/SMS/webhooks/payments, verified licensed administrative geography, preorder/expiry/refund/accounting policy and R6 production readiness remain separate owner-controlled gates. Next action after safe feature delivery: independent code review; no merge or deployment by this task. See R5_REVIEW.md, R5_OPERATIONS.md, R5_PROVIDERS.md and R5_MIGRATIONS.md. Final task response supplies verified GitHub delivery details.

R5 independent-review corrections, cycle1 (2026-11-06): required shipping/shipment
snapshots, role-scoped private-cost projections, inventory server-side cost
preservation, per-submission checkout locking and strict outbox lease completion
are implemented. Seven new cases reproduced the starting risks. Corrected unit/API
97/97, static/build gates and six desktop/mobile two-session/role checks passed.
Actual PostgreSQL17.11 application/pg.Pool checks proved independent-product
progress and retained reservation/idempotency/cart/outbox invariants. See
R5_REVIEW_CORRECTIONS.md. Existing PR11 API read is Forbidden; no new PR was made.
Cycle2 and full final regression follow before correction delivery.

R5 independent-review corrections accepted (2026-11-06): both review cycles are
complete. Final corrected code passed99/99 unit/API,90 browser cases with six
intentional duplicate viewport/project skips (5.4m), typecheck/lint/build/diff and
both PostgreSQL17.11 scripts. Native verification now includes actual pg.Pool/API
snapshot races, checkout/cart/stock/idempotency and outbox completion, beyond SQL
compatibility. Supported inventory writes omit private cost; shipping/shipment
snapshots are mandatory. No new schema/dependencies/protected-tree changes.
Exact21-file correction inventory and failures/fixes are in
R5_REVIEW_CORRECTIONS.md. Existing PR11 Git head is verifiable; GitHub API metadata
reads are Forbidden, so Draft boolean/description changes remain unavailable.
Push corrections only to the existing R5 branch and stop for independent review;
no merge, deployment, production migration or live provider activation occurred.
