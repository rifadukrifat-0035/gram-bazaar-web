# R7 branch reconciliation, recovery and verification

Date: 2026-11-09 (Asia/Dhaka)

## Source identity

- Source A: `feat/r7d-r7h-final-development` at
  `d561c5d0a0545ca1bcc0df205b7a47d0582e4d9f`.
- Source B: `feat/r7e-r7h-final` at
  `8d18cb5044d5c20488e3278c649fe46fa40ed418`.
- Merge base: `0309a9c9cf08ee0534b977db3bd174ce63be6dc1`.
- Reconciliation branch: `feat/r7-reconciliation-20261109`.

Source A was selected as the base because it contains the recovered/verified R7C
line and the newer R7D truthful tracking implementation. Its exact-HEAD run
42479779579 independently showed both `quality` and `disposable-postgres`
SUCCESS before reconciliation. Source B had no exact-SHA Actions run at start;
its reported local counts are provenance, not current verification.

## Comparison and accepted integration

Accepted selectively from Source B:

- root defaults to `/en`; SEO `x-default` is English;
- top-level brand labels no longer imply a permanent Rajshahi-only scope;
- explicit product `package_value`, `package_unit` and
  `shipping_weight_grams` metadata;
- package metadata in catalog/admin projections and editing;
- client-only courier capability module/import;
- five-litre mustard-oil development fixture and placeholder artwork.

Source A remains authoritative for R7D tracking/query/projection code, R7C
dispatch state/idempotency, role fences, inventory/reservation/COD behavior,
privacy boundaries and the R7D header accessibility fixes.

## Rejected, corrected or deferred

- Rejected Source B's migration filename `015_product_package_metadata.sql`.
  R7C already owns immutable `015_courier_dispatch_safety.sql`; package metadata
  is reconciled as `016_product_package_metadata.sql`.
- Rejected wholesale Source B `lib/couriers.ts`, which came from the older
  R7C WIP line. The client capability split is accepted without reintroducing
  server courier-dispatch/adapter exports.
- Preserved Source A's accessible announcement/demo regions and counted bag name;
  only neutral brand text is integrated.
- Corrected persistence semantics so an explicit unknown
  `shipping_weight_grams = NULL` can replace stale recorded weight instead of
  silently coalescing to the old value.
- Added DB positivity checks for package value and verified shipping weight.
- No new package-price calculation was invented. Existing checkout math stays
  unchanged.

## Business-truth guard

The mustard-oil fixture is intentionally `draft`, stock `0`, non-featured,
and `shipping_weight_grams IS NULL`, with package metadata `5 l`. The stored
price value represents the Source B draft BDT 1,150 intent only. Because existing
commerce math remains weight-based, this volume product must stay non-orderable
until pricing semantics, stock, source/package details and courier shipping
weight are independently owner-verified.

## Current verification status

Focused reconciliation regression:
`tests/r7-reconciliation.test.ts` checks the draft/zero-stock/unknown-weight
fixture, nullable schema truth, English default, continued R7D tracking presence,
and the browser-safe courier capability boundary.

The full workflow now includes `feat/r7-reconciliation-*` and will run the
existing Unit/API, secret/version, typecheck, lint, production build/startup,
owner-preview, MFA, focused/full desktop/mobile E2E, and disposable PostgreSQL
migration/concurrency/backup-restore gates.

Actual implementation-head and final docs-head CI results will be appended after
GitHub completes them. No historical test count is being reused as a current pass.

## Scope limits / remaining R7E-R7H work

No main merge, production deployment/data change, live courier/provider
activation, credential/permission change, pricing-model redesign, major animation
work, or R7D rewrite is part of this reconciliation. Real product photography,
verified mustard-oil shipping weight/stock/pricing semantics, provider/merchant
approval, staging/release approval, monitoring/domain decisions and manual
accessibility/device review remain owner-controlled gates.


## Verified implementation checkpoint

Implementation SHA: `1acdc123cb5789f8787ed503f69303f4e4b8ab4f`.

Exact-HEAD GitHub Actions run **42542715006** completed with both jobs
**SUCCESS**:

- `quality`: focused R7 reconciliation/tracking/courier/SEO tests **29/29**;
  full Unit/API **252/252**; TypeScript, ESLint, production build, production
  startup refusal, isolated HTTP login, committed-secret scan, security-version
  floors and production dependency audit all passed. Owner-preview lifecycle
  passed; dedicated MFA browser test **1/1**; retained focused login/registration/
  checkout/admin E2E **16/16**; focused R7D tracking E2E **4/4**; full desktop
  **79 passed + 3 intentional skips**; full mobile **79 passed + 3 intentional
  skips**.
- `disposable-postgres`: MFA retirement/rotation/revocation, real PostgreSQL
  migration/ledger concurrency/backup-restore and retained R7B review/commerce
  concurrency all passed.

No historical test count was substituted for this evidence. Source B's committed
checkpoint says 118 local tests, while the owner-provided publication note says
218; because those historical figures conflict and Source B had no exact-SHA
Actions run, neither is used as current acceptance evidence.

## Independent reconciliation review

The cumulative diff was reviewed separately after integration. Evidence-backed
corrections made before the verified run:

- removed the unsupported SEO statement that catalogue products came from
  "trusted sources";
- renamed the unverified `Pure Mustard Oil / খাঁটি সরিষার তেল` development
  fixture to neutral draft wording rather than asserting purity before sourcing
  evidence exists;
- allowed an explicit NULL shipping weight to clear stale admin data;
- scoped migration016 constraint discovery to the products relation;
- preserved Source A's R7D accessibility semantics and R7C server/client courier
  boundary rather than accepting older Source B versions wholesale.

Server checkout was also reread: order creation still requires the current
product row to be `status='active'` and have sufficient available stock under
lock, so the zero-stock draft mustard-oil fixture cannot be made orderable by
bypassing storefront filtering.

Critical R7D/R7C source files and tests were compared by blob SHA against Source A
and remained byte-for-byte unchanged, including tracking/query components,
R7D focused/E2E tests, courier-dispatch/safety and immutable migration015.

## Publication classification

The verified implementation is published normally on
`feat/r7-reconciliation-20261109`; no force push, source-branch rewrite, main
merge, production mutation or provider activation occurred. This report update
is documentation-only. Its final delivery SHA and its own exact-HEAD Actions
result are intentionally pinned outside the commit after GitHub evaluates it,
because a commit cannot truthfully contain its own SHA before it exists.


## Final-checkpoint CI nondeterminism review

The first reports-only exact-HEAD run attempt exposed a pre-existing R6 MFA test
flake: the test regenerated `totpCode(secret)` for a supposed replay assertion,
so crossing a real 30-second TOTP boundary could produce a valid new code. That
attempt observed 200 where the test expected 401. The test now captures the exact
rotation code and reuses that consumed value for replay, strengthening the
original security assertion without changing runtime MFA behavior.

A same-SHA retry then passed Unit/API but exposed a separate owner-preview harness
flake: lazy rendering detached an image node between visibility and
`scrollIntoViewIfNeeded`. The capture helper now re-resolves indexed locators
and performs a bounded three-pass retry; it still fails if the image DOM cannot
stabilize and still requires all accessibility/screenshot evidence. No product
assertion, timeout policy, security control or browser coverage was removed.

These harness fixes are included in the final reconciliation source and require a
fresh exact-HEAD full workflow before final classification.


A subsequent full run exposed a focused storefront diagnostic gap: the guest
checkout test clicked submit and immediately relied on Playwright's incidental
five-second locator wait without first asserting the order API outcome. The test
was changed to wait for the exact `POST /api/orders` response. That diagnostic
run proved the order was successfully created with HTTP `201 Created`, exactly
matching the server handler contract, while the temporary assertion incorrectly
expected 200. The assertion is now corrected to 201; the confirmation heading and
private-token checks remain unchanged and their timeout was not increased. This
was a test instrumentation defect, not a checkout runtime failure.


## Final checkout-contract correction

Exact-HEAD run 42545603784 on `1a9556a0de589f4f3a00bde2becf7a42b72a7052`
reached the focused storefront checkout test after focused R7, Unit/API, types,
lint, build, startup, owner-preview and MFA gates had passed; PostgreSQL was also
SUCCESS. Its diagnostic assertion observed HTTP **201** from `POST /api/orders`
while expecting 200. The runtime handler explicitly returns
`json(await createOrder(...), 201)`, so the test assertion—not order creation—
was wrong. Commit `0e407fbee51a09764093fe6608b581e2d0e7a78c` corrects the assertion
to 201 without relaxing the confirmation/token checks. A fresh exact-HEAD full
workflow is required before final classification.
