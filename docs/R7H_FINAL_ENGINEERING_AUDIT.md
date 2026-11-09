# R7H Final Engineering Audit

Date: 2026-11-09 (Asia/Dhaka)

## Classification

**ENGINEERING RELEASE CANDIDATE VERIFIED** for the currently actionable, in-scope engineering work at implementation checkpoint `65f691b07c866cbf434009bce2f7d7ba5a946868`.

This is an engineering acceptance classification only. It is not a public-production readiness claim, owner/business approval, external penetration test, accessibility certification, production Supabase verification, or provider activation.

## Baseline and scope

- Verified R7G baseline branch: `feat/r7g-premium-animation-20261109`
- Verified R7G baseline SHA: `a7e3fc2bc1ddce7cca19f1bf266e6dd5bac09007`
- Baseline Actions run: `42562571027`
- R7H branch: `feat/r7h-final-engineering-audit-20261109`
- Accepted R7H implementation SHA: `65f691b07c866cbf434009bce2f7d7ba5a946868`
- Accepted implementation Actions run: `42570317134`
- Run URL: https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42570317134
- Both `quality` and `disposable-postgres`: **SUCCESS**
- `main` was not merged or rewritten.
- Existing migrations 001–016 were not modified.
- No production deployment, persistent Supabase mutation, live courier/payment/SMS/email activation, real-key rotation or repository-permission change was performed.

The R7H source delta is intentionally small and audit-oriented: workflow gating, dependency advisory classification, owner-review evidence expansion, and integrated R7H invariants. No runtime commerce business logic was changed.

## Integrated coverage

The audit reconciled the prior R7 branch reconciliation, R7E/F catalogue/language acceptance, R7G animation acceptance, R7 progress report, and R6 security/release-readiness evidence. The final requirement matrix is maintained separately in `docs/R7_MASTER_REQUIREMENT_MATRIX.md`.

Verified application boundaries include:

- English-first root and stable English/Bengali storefront routes.
- Product catalogue, product details, media/gallery provenance, package metadata and server-authoritative sale eligibility.
- Real cart state, guest COD checkout, account authentication, account order history and private tokenized tracking.
- Draft mustard-oil truth: 5 L catalogue metadata, zero stock, unknown shipping weight, draft/non-orderable, owner confirmation still required.
- Admin catalogue, inventory, order review, Approve/Hold/Resume/Reject, COD state boundaries, manual shipment records and courier-reconciliation safety.
- R7G product-to-bag presentation after successful cart mutation only, independent concurrent flights, reduced-motion/fallback behavior and presentation/server separation.
- Authentication, privileged MFA/recovery, session/role revocation, origin/CSRF admission, CSP, no-store responses, startup refusal, bounded validation, privacy projections and private audit boundaries.
- Migration ledger integrity, native PostgreSQL concurrency, disposable pg_dump/pg_restore and recovery refusal behavior.
- Automated WCAG/Axe checks, desktop/mobile regression, keyboard/focus/reduced-motion coverage and bundle-growth measurement.
- Canonical/hreflang/x-default SEO behavior together with development noindex/robots protection.

## Material findings and disposition

### 1. Owner-review evidence incompleteness — resolved

The inherited owner-preview package did not capture private customer tracking, admin inventory, or admin order verification/dispatch views, and its evidence JSON did not map every screenshot to an exact Git SHA, route, viewport and scenario.

R7H expanded `scripts/verify-owner-preview.mjs` so the private synthetic review package now includes those views and a `reviewManifest`. CI requires a 40-character `GITHUB_SHA`, records viewport/path/scenario and Axe result metadata, and continues to require zero third-party browser requests.

A first implementation attempt exposed a harness locator defect: an exact text locator could not find an order ID because the table cell also contained a nested date. The final harness selects the synthetic order row by contained order ID and then operates the row-local Manage control. No application search behavior or assertions were weakened.

### 2. Development dependency advisory chain — classified and gated

`npm audit --omit=dev` reports **0 production vulnerabilities**.

The full dependency audit reports one known moderate development-tooling advisory identity, `GHSA-g3hv-75wg-m249`, propagated through the current ESLint/TypeScript tooling tree. R7H did not use `npm audit fix --force`, because npm proposed a breaking dependency change rather than a compatible production fix.

`scripts/review-r7h-dependency-audit.mjs` now fails CI for any unknown advisory, production dependency exposure, low/high/critical severity, changed advisory identity, or movement outside the exact dev-only dependency tree. The known moderate chain is therefore explicit and fail-closed rather than silently ignored.

### 3. R7H static invariant assumptions — corrected

Early R7H focused tests incorrectly assumed that mustard oil was represented as an object literal and that the animation pointer-event rule lived inline in the component. The actual implementation uses seed tuples/SQL for mustard oil and CSS for `.bag-motion-layer`. The tests were corrected to assert the real source boundaries without weakening the business or accessibility invariant.

## Security and privacy review

Fresh exact-source checks passed:

- high-confidence tracked-file secret scan;
- pinned known-security floors for Next.js/React/Sharp;
- production dependency advisory audit: **0 vulnerabilities**;
- classified full dependency review;
- privileged MFA browser enrollment/recovery/replay test;
- offline MFA retirement visibility, rotation and revocation verifier;
- role/RBAC and R7B concurrency tests;
- request-origin/CSRF, session, rate-limit, body-validation and error-redaction regressions through the complete Unit/API suite;
- production startup refusal and isolated HTTP positive control;
- private customer tracking projections and courier raw-data non-disclosure;
- owner-preview browser made **zero external requests**.

These are internal engineering checks, not evidence of a third-party penetration test. Real production infrastructure, credentials, reverse-proxy/TLS behavior and Supabase policies remain external gates.

## Database and recovery review

Migrations `001_initial.sql` through `016_product_package_metadata.sql` remain immutable and are explicitly asserted by R7H tests.

The disposable PostgreSQL job passed:

- MFA retirement/rotation/revocation verification;
- real PostgreSQL migration replay/ledger checks;
- transaction/concurrency behavior;
- backup/archive handling;
- actual disposable `pg_dump` / `pg_restore` rehearsal;
- R7B review/commerce concurrency.

This does not prove that the real Supabase project has been backed up or restored.

## Accessibility and UX

The owner-review harness uses unexcluded Axe WCAG 2A/2AA/2.1AA/2.2AA scans and passed on the captured synthetic views. Evidence includes English/Bengali storefront, catalogue empty state, product detail, real paused product-to-bag motion, cart, checkout, confirmation, customer account, private tracking, admin loading/error recovery, dashboard, products, inventory, order verification/dispatch, and mobile storefront/product/motion.

R7G reduced-motion, focus retention, motion cleanup and fallback tests remain green. No automated result is represented as a manual NVDA/VoiceOver/TalkBack or physical-device certification.

## Performance

The final R7H source does not change runtime application components relative to the accepted R7G implementation. CI nevertheless rebuilt and measured production JS against the verified R7E/F baseline:

- baseline: 12 chunks, 1,182,375 raw bytes, 330,877 gzip bytes;
- current: 12 chunks, 1,186,520 raw bytes, 332,344 gzip bytes;
- delta: **+4,145 raw bytes**, **+1,467 gzip bytes**, **+0.443% gzip**.

R7H therefore introduced no new runtime JS regression beyond the already accepted lightweight R7G delta.

## Fresh implementation verification

Actions run `42570317134` on exact SHA `65f691b07c866cbf434009bce2f7d7ba5a946868`:

- focused R7/R7H suite: **45 passed, 0 failed, 0 skipped**;
- full Unit/API: **269 passed, 0 failed, 0 skipped**;
- TypeScript: PASS;
- ESLint: PASS;
- safe isolated production build: PASS;
- production-JS comparison: PASS;
- production startup refusal: PASS;
- isolated HTTP login: PASS;
- owner-review lifecycle/Axe/evidence: **1 passed**;
- privileged MFA browser: **1 passed**;
- focused login/registration/checkout/admin E2E: **16 passed**;
- focused R7D tracking E2E: **4 passed**;
- focused R7G interaction E2E: **8 passed**;
- full desktop: **87 passed, 3 intentional skips**;
- full mobile: **87 passed, 3 intentional skips**;
- production dependency audit: **0 vulnerabilities**;
- disposable PostgreSQL suite: PASS.

## Owner-review evidence

Private Actions artifact:

- Name: `r7h-owner-review-65f691b07c866cbf434009bce2f7d7ba5a946868`
- Artifact ID: `13652963330`
- Size: 13,734,682 bytes
- Digest: `sha256:71cec00f3ba33e35c5f06c2f773735df0aca0c0e23419c5aa4bf7f0f9c043f39`
- Retention: seven days
- Source SHA: `65f691b07c866cbf434009bce2f7d7ba5a946868`
- Artifact URL: https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42570317134/artifacts/13652963330

The evidence uses synthetic/disposable accounts and data. It is not a public interactive preview URL.

## Release-gate matrix

| Gate | R7H disposition |
| --- | --- |
| A. Engineering verification | **Verified** for current in-scope source: CI, source/test security, browser regressions, database rehearsal and evidence package are green. |
| B. Owner/business verification | **Open**: product truth, prices/costs, photographs, policy text, delivery coverage/rates, mustard-oil sale authorization and litre/piece pricing semantics require owner decisions. |
| C. External infrastructure verification | **Open**: real hosting/TLS, production Supabase/RLS/backups, domain/indexing, live courier/provider credentials, production MFA keys, monitoring/protected staging and external certifications require separate approval/evidence. |

## Final engineering disposition

The integrated R1–R7G implementation, as exercised by R7H, qualifies as an **ENGINEERING RELEASE CANDIDATE VERIFIED** once the documentation-only final branch tip also passes exact-HEAD CI.

No public-production readiness claim is made. No R8/R9 work, live-provider integration or deployment is authorized by this report.
