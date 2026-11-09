# R7G premium animation acceptance

Date: 2026-11-09 (Asia/Dhaka)

## Baseline

- Verified starting branch: `feat/r7ef-final-completion-20261109`
- Verified starting SHA: `c356d9b65470d787d2c2e9e224034f2dd92b35c9`
- Starting exact-HEAD Actions run: `42551970259`
- Starting `quality` and `disposable-postgres`: SUCCESS
- R7G branch: `feat/r7g-premium-animation-20261109`
- No merge to `main`, deployment, provider activation, database mutation, or migration rewrite.

## Reuse / gap matrix

| Area | Reused | R7G addition |
| --- | --- | --- |
| Cart truth | Existing `useShoppingCart`, `Storefront.add`, purchase rules, persisted cart | Presentation event only after confirmed local add succeeds |
| Bag semantics | Existing header bag button, counted accessible label, drawer | Real DOM destination ref and restrained receive reaction |
| Product cards | Existing ProductCard, image provenance, availability, wishlist | CSS-only depth/tilt, image polish, explicit Explore Product affordance |
| Product detail | Existing ProductGallery, package controls, add/buy actions | Same add path can provide a visual motion source; optional truthful illustrative preview |
| Feedback | Existing bilingual `role=status` toast | Reused for reduced-motion / missing-destination fallback |
| Motion foundation | Existing CSS transitions and `EditorialMotion` | Reusable `BagMotionLayer`; no competing cart store |
| Reduced motion | Existing global media query | Flight creation itself is skipped when reduced motion is requested |
| Visual evidence | Existing private owner-preview screenshots + Axe | Desktop/mobile paused real-flight screenshots retained as private CI artifact |

## Animation architecture

`components/presentation/BagMotionLayer.tsx` owns only temporary visual flight
objects. It cannot write cart/order/database state and imports no server commerce
or courier modules. `Storefront.add` performs existing cart validation/mutation
first. Only a successful add can call `launchBagMotion`.

The moving thumbnail is measured from the actual product image and targets the
existing counted shopping-bag button. The visual uses fixed positioning,
pointer-events none, transform/opacity animation and per-flight IDs so rapid
successful additions do not share one mutable animation object.

Core flight duration: **620 ms**, within the requested 450–750 ms range.

Fallbacks:

- reduced motion: no flight object;
- missing/off-screen destination: no flight object;
- unavailable source image: presentation layer falls back to existing branded
  `/jaggery.svg`;
- navigation: route effect clears temporary flight state;
- all fallback cases retain the existing bilingual status confirmation and real
  cart count.

## Premium cards and shopping bag

Product cards retain their original semantic controls and normal non-JS layout.
On fine-pointer hover they gain restrained perspective/depth and image scaling.
Touch receives only a small active-state response. Focus-within gets a visible
outline rather than relying on hover.

The existing accessible bag button remains the real cart control. R7G adds a
short receive tilt/glow treatment and does not create a canvas-only replacement.

## Selected product previews

Mango and jaggery categories receive an extensible `details`-based illustrative
preview built with CSS gradients/transforms and existing icons. It is explicitly
labelled in Bengali and English as illustration/demo media and states that it
does not represent actual merchant stock, size, colour, freshness or quality.

No genuine product photography, 3D asset, nutrition/organic/chemical-free claim,
or stock truth was invented. Advanced cinematic product-specific media remains
asset-dependent.

## Dependencies and migrations

No animation/3D dependency was added. In particular, no Framer Motion, Motion,
Three.js, React Three Fiber or Lottie package is introduced.

No production database migration is added. Existing migrations 001–016 remain
untouched.

## Performance

Implementation uses GPU-friendly transform/opacity animation; no continuous
scroll listener or animation frame loop is introduced.

A source-level audit before final production measurement found approximately
6.6 KB of additional UTF-8 client TS/TSX source across the six directly changed
client components. This is **not** presented as bundle size.

CI performs a reproducible production comparison against verified baseline
`c356d9b65470d787d2c2e9e224034f2dd92b35c9`: both sources build from locked
dependencies and `.next/static/chunks/**/*.js` are measured identically.

Fresh implementation run `42559256522` measured:

- baseline: 12 JS chunks, 1,182,375 raw bytes, 330,877 gzip bytes;
- R7G: 12 JS chunks, 1,186,520 raw bytes, 332,344 gzip bytes;
- R7G delta: **+4,145 raw bytes**, **+1,467 gzip bytes**, **+0.443% gzip**.

No animation dependency was added to obtain this result.

Layout shift is minimized by using fixed overlay flight imagery and
transform/opacity-only motion; no DOM layout slot is inserted for the flying
thumbnail. Final acceptance still relies on real desktop/mobile browser review.

## Accessibility behavior

- existing counted bag accessible name preserved;
- keyboard focus is not programmatically moved by add-to-bag motion;
- product card focus remains visible;
- `prefers-reduced-motion: reduce` skips flight creation and global CSS removes
  transitions/animations;
- immediate bilingual `role=status` feedback remains available;
- motion overlay is `aria-hidden` and pointer-events none;
- previews use native `details/summary` semantics rather than an unnecessary
  modal/dialog;
- owner-preview retains Axe WCAG scanning on captured views.

## Adversarial coverage

Focused R7G tests cover:

1. successful add-to-bag and real final count;
2. no animation state as source of cart truth;
3. rapid successful additions with independent flight objects;
4. seasonal zero-stock rejection;
5. mustard-oil draft non-orderability;
6. moving-image fallback;
7. missing/off-screen destination fallback;
8. route cleanup while motion is active;
9. reduced-motion behavior;
10. keyboard focus retention;
11. responsive/mobile owner-preview capture;
12. Bengali/English illustrative labels;
13. preview open/close behavior;
14. presentation/server-boundary isolation;
15. inherited checkout/COD/inventory/auth/tracking regressions through full suites.

Tests use paused Web Animations state where a deterministic in-flight frame is
needed; arbitrary sleep-based animation assertions are not used.

## Visual evidence

The owner-preview harness captures genuine browser-rendered normal states plus:

- `product-add-motion-desktop.png`
- `product-add-motion-mobile.png`

The workflow retains `test-results/owner-preview` as a private seven-day GitHub
Actions artifact. Fresh implementation run `42559256522` produced artifact
`r7g-owner-preview-6e7facbbecfcc4d063cff132dc86db6a9c3eb2e8`
(ID `13648593448`, 13,246,283 bytes, SHA-256 digest
`0950710cc19ac2cd4ba5931a37ec5d0c01cc2c46e01519dd5417c2396156e2e8`).

The archive contains 16 genuine browser screenshots plus
`review-evidence.json`, including both
`product-add-motion-desktop.png` and `product-add-motion-mobile.png`.
Every captured Axe scan records zero automated WCAG violations; some
`aria-prohibited-attr` and `color-contrast` rules remain marked incomplete
for manual review. The owner-preview recorded zero external browser requests.
Generated concept artwork is not used as implementation proof.

## Independent review findings already corrected

During iterative acceptance, evidence/test issues were corrected without
weakening runtime policy:

- inline-style-based animation freezing was replaced with Web Animations control
  so CSP is not weakened;
- draft mustard-oil E2E stopped assuming a public-header state that is not part
  of its non-orderability invariant;
- route-cleanup E2E was made viewport-independent;
- owner-preview checkout now gates response observation on actual UI readiness;
- motion screenshots remain real browser captures, not generated substitutes.

## Verified implementation checkpoint

Implementation SHA: `6e7facbbecfcc4d063cff132dc86db6a9c3eb2e8`.

Fresh exact-HEAD GitHub Actions run `42559256522` completed with both jobs
**SUCCESS**.

Fresh current results:

- focused R7/R7G unit suite: **40 passed, 0 failed, 0 skipped**;
- full Unit/API: **264 passed, 0 failed, 0 skipped**;
- TypeScript: PASS;
- ESLint: PASS;
- safe isolated production build: PASS;
- verified-baseline production-JS comparison: PASS;
- production startup-refusal gate: PASS;
- isolated HTTP login: PASS;
- owner-preview lifecycle/Axe/real screenshot capture: **1 passed**;
- dedicated privileged MFA browser: **1 passed**;
- focused login/registration/checkout/admin E2E: **16 passed**;
- focused R7D customer tracking E2E: **4 passed**;
- focused R7G premium interaction E2E: **8 passed**;
- full desktop E2E: **87 passed, 3 intentional skips**;
- full mobile E2E: **87 passed, 3 intentional skips**;
- offline committed-secret scan: PASS;
- known-security dependency floors: PASS;
- production dependency audit: **0 vulnerabilities**;
- disposable PostgreSQL MFA retirement/rotation/revocation: PASS;
- real PostgreSQL migration, ledger concurrency and backup/restore: PASS;
- R7B review and commerce concurrency: PASS.

No historical R7E/F test count is substituted for these fresh results.

This document update is documentation-only. A final exact-HEAD Actions run on
the report tip is required before R7G delivery classification.

## Optional asset-dependent follow-ups

Authentic mango cut-section/rotation media and richer jaggery texture/syrup
cinematics require approved real product-specific assets. They are not claimed
complete and do not block the core R7G interaction milestone.

## Remaining R7H and external gates

R7H final release review is not started. Production release still requires
owner-controlled domain/indexing, product media/business truth, delivery/provider,
manual device/assistive-technology, staging/production and deployment approvals.
