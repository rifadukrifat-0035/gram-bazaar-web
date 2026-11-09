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
