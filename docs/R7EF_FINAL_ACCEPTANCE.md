# R7E–R7F final acceptance

Date: 2026-11-09 (Asia/Dhaka)

## Baseline and branch

- Verified baseline branch: `feat/r7-reconciliation-20261109`
- Verified baseline SHA: `086543b000d075b6c1b94420d199e5bb33b7f188`
- Baseline GitHub Actions run: `42546823215` — `quality SUCCESS`, `disposable-postgres SUCCESS`
- Continuation branch: `feat/r7ef-final-completion-20261109`
- No preserved branch was rewritten or force-pushed.

## Requirement-to-code gap matrix

| Requirement | Baseline state | R7E–R7F action |
| --- | --- | --- |
| Product create/edit, draft/publish, category/seasonal states | Already implemented in admin/API | Reused; no catalogue rewrite |
| Bengali/English product name/description | Already persisted and rendered | Reused |
| Product gallery/media upload, validation, normalized image storage | Existing R6/R7 media/gallery path with role, signature, size/pixel and isolation tests | Reused; mustard-oil placeholder is now explicitly classified as a demo image |
| Package value/unit and nullable shipping weight | Migration016 + domain/admin/catalog projections already present | Reused; no schema rewrite |
| kg/g/L/ml/piece metadata | Schema already supported these explicit units | Added fail-closed commerce guard so non-mass units cannot be published active or ordered under the existing kg-priced engine |
| Mustard-oil 5 L fixture | Draft, BDT1150 intention, zero stock, unknown shipping weight, non-featured | Preserved unchanged as non-orderable |
| Stock reservation / COD / server-authoritative price | Existing order transaction and R7B/R7C controls | Reused; checkout additionally rejects unsupported non-mass units even if DB state is manipulated outside admin |
| Admin authorization/error handling | Existing role gates and safe error mapping | Reused; active non-mass package save now fails before persistence |
| English-first root | Already redirects `/` to `/en` | Reused |
| Stable `/en` and `/bn`, language context | Existing header switch preserves the current slug | Reused and covered by focused regression |
| Bilingual customer journeys / R7D tracking accessibility | Already covered across storefront/account/tracking/browser suites | Reused; no R7D accessibility regression |
| Brand suitability beyond one-city exclusivity | Residual customer copy still repeatedly presented Rajshahi as the brand scope | Corrected to Bangladesh/Bengal-neutral copy while leaving operational demo hubs/rates untouched |
| Canonical/hreflang/x-default/OG | Existing `localizedMetadata` already uses English x-default and validated HTTPS origin | Reused |
| Development/staging indexing | Metadata noindex + robots disallow all | Preserved; no public sitemap is introduced before release/domain approval |
| Responsive/accessibility foundation | Existing axe, owner-preview and desktop/mobile coverage | Reused; no R7G animation/3D work |

## New implementation and fixes

1. Added `lib/product-package.ts` as the single fail-closed rule for the current
   weight-priced commerce engine. `kg` and `g` remain compatible; `l`, `ml`
   and `piece` remain valid catalogue metadata but are not sale-authorized.
2. Admin product save rejects `status=active` for a non-mass package unit.
3. Order creation independently rejects a non-mass unit, protecting against
   out-of-band database/admin mistakes.
4. The five-litre mustard-oil draft remains BDT1150 intention, zero stock,
   `package_value=5`, `package_unit=l`, `shipping_weight_grams=NULL`,
   draft and non-orderable. No litre price formula, weight, stock or cost was invented.
5. `/mustard-oil.svg` is explicitly recognized as development placeholder
   artwork rather than ordinary content imagery.
6. Customer-facing hero/trust/contact/footer copy no longer frames Rajshahi as
   an exclusive brand/customer scope. Demo shipping hubs/rate fixtures remain
   unchanged because they are operational test data, not brand claims.
7. CI now runs this branch and the focused R7E–R7F regression file.

## Additive migrations

None. Published migrations 001–016 remain unchanged. In particular,
`016_product_package_metadata.sql` is preserved as required.

## Focused adversarial coverage

Added/strengthened coverage for:

- non-mass active product save rejection;
- direct-database non-mass checkout rejection;
- draft volume metadata persistence with unknown shipping weight;
- invalid package-unit schema rejection;
- mustard-oil placeholder provenance;
- English-first routing and slug-preserving language switch;
- nationwide-neutral brand copy;
- canonical BN/EN alternates, English x-default and development noindex/robots.

Existing suites continue to cover unauthorized admin access, malicious/invalid
image uploads, fallback image rendering, legacy kg cart/COD behavior, mobile
responsive behavior, customer privacy, R7B approval, R7C dispatch and R7D tracking.

## Verified implementation checkpoint

Implementation SHA: `00918aa6b359d63eb5a6ce65c24f8c175e31481f`.

Exact-HEAD GitHub Actions run **42550240566** completed with both jobs
**SUCCESS**.

Fresh current results:

- Focused R7E/R7F + inherited R7 reconciliation/tracking/courier/SEO:
  **35 passed, 0 failed, 0 skipped**.
- Full Unit/API: **259 passed, 0 failed, 0 skipped**.
- TypeScript: PASS.
- ESLint: PASS.
- Safe production build: PASS.
- Production startup-refusal gate: PASS.
- Isolated HTTP login: PASS.
- Owner-preview lifecycle/accessibility capture: **1 passed**.
- Dedicated privileged MFA browser: **1 passed**.
- Focused login/registration/checkout/admin E2E: **16 passed**.
- Focused R7D customer tracking E2E: **4 passed**.
- Full desktop E2E: **79 passed, 3 intentional skips**.
- Full mobile E2E: **79 passed, 3 intentional skips**.
- Offline committed-secret scan: PASS.
- Known-security dependency floors: PASS.
- Production dependency audit: **0 vulnerabilities**.
- Disposable PostgreSQL MFA retirement/rotation/revocation: PASS.
- Real PostgreSQL migration, ledger concurrency and backup/restore: PASS.
- R7B review and commerce concurrency: PASS.

Run URL:
`https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42550240566`.

No historical baseline count is substituted for these fresh results.

## Evidence-backed failures corrected during acceptance

1. The first focused acceptance run exposed a syntax error in the newly added
   language-switch regression itself. The test was rewritten as semantic source
   assertions; runtime behavior was not changed to hide the failure.
2. Independent review found the inherited `inventory` product-edit role could
   mutate newly introduced package metadata. Package value/unit/shipping weight
   are now fenced against inventory-only mutation while existing inventory
   workflows remain compatible.
3. Full Unit/API then proved the active non-mass package validator returned a
   sanitized HTTP 500 because it threw a generic internal error. The server now
   returns an explicit HTTP 400 validation error while checkout independently
   remains fail-closed. The unchanged adversarial expectation subsequently passed.
4. Bilingual review found a raw category identifier on Bengali product detail and
   English-only division option labels in Bengali checkout. Both now reuse
   localized data while preserving canonical stored values.

## Independent final source review

The cumulative R7E/R7F diff was reviewed after implementation. No migration was
added or rewritten. R7B approval, R7C courier dispatch, R7D tracking, inventory
reservation/COD logic, media security and production safety boundaries remain
inherited rather than reimplemented. The new package guard deliberately blocks
sale authorization for litre/ml/piece products until an owner-approved pricing
model exists; it does not fabricate one.

The final report commit that follows this implementation checkpoint is
documentation-only. Its own exact SHA cannot be truthfully embedded inside
itself; the final delivery SHA and its exact-HEAD Actions result are pinned in the
milestone handoff after GitHub evaluates that report-only commit.

## Business-data uncertainties and external approvals

Still owner-controlled and intentionally unresolved:

- real mustard-oil stock, cost, verified shipping weight and sale authorization;
- any litre/piece pricing semantics;
- genuine product photography/source/package claims;
- final nationwide delivery coverage/rates;
- provider/merchant activation;
- production/staging migration approval, domain/indexing decision and release approval;
- manual device/assistive-technology review.

## Remaining R7G / R7H

R7G premium micro-animation/product-to-bag/selected 3D-style experience and R7H
final release review are intentionally not started by this milestone.
