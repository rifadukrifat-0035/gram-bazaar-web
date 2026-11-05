# R4 review and verification record

## Baseline and scope

Started from clean `origin/main` at
`a181484412be226b3983ef35246fed0730790ff2`, the merged R3 baseline.
R4A–F work is on `feat/r4-rajshahi-harvest-editorial`. Baseline:
52 Node unit/API tests, 36 Chromium desktop/Pixel 7 browser tests, typecheck,
ESLint and production build passed. Node 24.22.1, npm 11.9.0, Next 16.4.3,
React 19.3.1 and the existing installed dependencies were used.

No business API, migration, schema, authentication, stock, order, payment,
production credentials, dependency manifest/lockfile, `hosting-preview/` or
`design-studies/` changes. All mutating verification used the existing guarded,
unique disposable PGlite environments. No production database was accessed.

## Package inspections

- **A:** rendered baseline/foundation screenshots in both languages; visible
  content, responsive overflow, typecheck/lint/build. No motion dependency.
- **B:** screenshot review caught legacy flex hero artwork squeezing the new
  edition caption beside its image. Changed artwork to block layout, captured
  corrected screenshots and retested navigation/CMS rendering.
- **C:** corrected an initial helper-arity TypeScript error before acceptance.
  Mobile screenshots exposed overlapping inherited sticky purchase buttons;
  restored normal flow and added a package jump link. Cached gallery images now
  inspect completion rather than retaining a loading label. Focused catalogue,
  gallery and storefront regressions passed after correction.
- **D:** initial new keyboard check failed because native dialog allowed Tab
  through browser chrome rather than directly wrapping the last control to the
  first. Added explicit forward/backward wrapping while retaining native modal
  inertness, Escape, focus return and body-scroll restoration. Retest passed.
- **E:** fixed low-contrast Sign out text and the tablet shell breakpoint.
  Corrected a test-only guessed SKU to the actual seeded GB-PATALI; the first
  run timed out on that selector and its second case was interrupted. Corrected
  desktop/mobile admin tests passed. Draft media/gallery selection was verified
  not to save product references.

## First independent internal review pass

This was a separate critique pass by the implementation agent, not an external
review or certification. Source inspection, rendered route captures and the
bilingual six-width matrix were used together.

| Severity | Surface | Observed defect | Correction and verification |
| --- | --- | --- | --- |
| Medium | Full cart page | Reused drawer heading was h2; page had no h1. Initial matrix failed at cart in all six widths. | Full-page bag uses h1; drawer retains h2. All six bilingual route sweeps passed afterward. |
| Medium | Typography | Existing external Google Fonts import depended on a blocked/unavailable font service in this environment. | Self-hosted the existing licensed families; real loaded font resources and zero Google Fonts requests verified. |
| Medium | Mobile product cards | Inherited wishlist targets were 36px. | Raised to 44px; reviewed corrected card captures. |

The corrected first matrix and focused design run passed **22 tests with six
intentional width/project skips**. No business assertions were weakened.

## Second adversarial internal review pass

Reinspected the corrected interface through actual viewport captures and contact
sheets, plus the complete business regression suite. Geometry-only overflow
checks had not caught these visual/interaction defects:

| Severity | Surface | Observed defect | Correction and verification |
| --- | --- | --- | --- |
| High | Checkout confirmation | On narrow screens, replacing the long form left the viewport near the footer and did not announce the new heading through focus. | Focus and instant scroll to confirmation heading after actual successful API response. Tests require focus and viewport presence; real bilingual disposable orders captured at six widths. |
| Medium | Mobile hero | Inherited fixed height let image extend below its new editorial frame/caption. | Content-sized frame. Explicit image/frame containment assertions and corrected Bengali 320px capture. |
| Medium | Tablet admin | At 768px the shell stacked but navigation retained its vertical desktop direction, consuming most of the viewport. | Horizontal contained navigation at <=768px, hidden redundant eyebrow. Explicit navigation-height check and corrected captures. |
| Medium | Header actions | Narrow header controls retained 30–34px legacy targets. | 44px targets, compact wordmark at <=360px. Explicit target-size assertions in every home capture. |
| Medium | Empty homepage pantry | With no eligible products, the section retained a heading and empty grid without explaining availability. | Added localized honest empty-season feedback and a real collection link; adversarial empty-catalogue test asserts the message. |
| Low | Hero navigation | Primary and secondary links did not clearly separate full shopping from collection exploration. | Real shop link and in-page collections link; story remains in navigation and the editorial section. |

A further targeted assertion caught **40px desktop header widths** after the
mobile fix. The same shared minimum was raised to 44px for all widths, and the
final suite was rerun after this correction. No screenshot or assertion was
substituted for a real API success.

## Browser acceptance and evidence

Public routes in English and Bengali: home top/middle/footer, menu, jaggery and
mango category, shop, search/filter/reset, product/gallery, cart/drawer, checkout,
real confirmation, login/register, guest/authenticated account, wishlist,
tracking, about, contact, FAQ, shipping, returns, privacy and terms.
Widths: **320, 360, 390, 768, 1024, 1440**. Admin stays English, with bilingual
product/CMS fields. Overview, Products, Orders, Analytics and Settings are swept
at every width; product preview/editor, media picker, gallery editor, CMS and
Customers have focused desktop/mobile captures. Existing tests exercise inventory
and order-staff role boundaries, real customer notes and authorized admin saves.

Before/after and representative final captures are in
[r4-evidence](r4-evidence/README.md). Full generated captures remain under
`/tmp/gram-r4-review1-corrected`, `/tmp/gram-r4-review2` and
`/tmp/gram-r4-final` during this task. Images and order codes contain only
synthetic disposable test records, never real customer or production data.

## Performance and accessibility limits

No new runtime package or continuous scroll handler. Seven local font subsets
sum to 286,432 bytes; only used faces load. ResourceTiming JSON records actual
encoded script/font sizes and a local unthrottled navigation sample. A buffered
layout-shift observer records the short sampled navigation, not a field Core Web
Vitals assessment. Reduced-motion runs verify zero running animations and near-zero
image transition duration; gallery zoom state is asserted separately.

Selected semantic foreground/background pairs were computed using standard sRGB
relative luminance: body 12.03:1, muted body 5.51:1, primary button 9.28:1, dark
story 9.14:1, accent/focus 6.50:1 and admin navigation 8.88:1. This is token-level
spot checking, not a full rendered contrast audit or WCAG certification.

Headless Chromium and Pixel 7 emulation do not replace real-device, Safari,
Firefox, assistive-technology, slow-network or field-performance acceptance.
No Lighthouse score is claimed. Real merchandise photography, approved launch
policies, production authentication/provider readiness and other documented
R5/R6 work remain outside this visual milestone. Existing CSV contents, invoice
print output, courier-detail editing and COD settlement UI are not newly claimed
as browser-verified by this R4 work.

## Final quality gates

Final exact counts and sampled resource evidence are recorded in PROGRESS.md
and r4-evidence/README.md after the last correction. No retries are configured.
The six deliberate skips allocate mobile widths to the mobile input project and
tablet/desktop widths to the desktop project; every requested width executes.

## Complete changed-file inventory

A = added, M = modified. No files were deleted.

| Change | File | Purpose |
| --- | --- | --- |
| A | `app/editorial.css` | Shared editorial/font presentation, integration, or 404 surface. |
| A | `app/fonts.css` | Shared editorial/font presentation, integration, or 404 surface. |
| M | `app/globals.css` | Shared editorial/font presentation, integration, or 404 surface. |
| M | `app/layout.tsx` | Shared editorial/font presentation, integration, or 404 surface. |
| M | `app/not-found.tsx` | Shared editorial/font presentation, integration, or 404 surface. |
| M | `components/Account.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `components/Admin.tsx` | Business-workspace presentation and accessible navigation/forms; contracts preserved. |
| M | `components/Checkout.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `components/Product.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `components/ProductGallery.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `components/Storefront.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `components/Tracking.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `components/admin/AdminLogin.tsx` | Business-workspace presentation and accessible navigation/forms; contracts preserved. |
| M | `components/admin/AdminSidebar.tsx` | Business-workspace presentation and accessible navigation/forms; contracts preserved. |
| M | `components/admin/OverviewSection.tsx` | Business-workspace presentation and accessible navigation/forms; contracts preserved. |
| A | `components/presentation/AccessibleDrawer.tsx` | Focused image/motion/ornament/modal presentation primitive. |
| A | `components/presentation/EditorialImage.tsx` | Focused image/motion/ornament/modal presentation primitive. |
| A | `components/presentation/EditorialMotion.tsx` | Focused image/motion/ornament/modal presentation primitive. |
| A | `components/presentation/HarvestOrnament.tsx` | Focused image/motion/ornament/modal presentation primitive. |
| M | `components/storefront/ProductCard.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `components/storefront/StorefrontHeader.tsx` | Storefront or customer-flow presentation and accessibility; existing state/API ownership retained. |
| M | `docs/ARCHITECTURE.md` | Implementation status, design/architecture boundary, or review findings. |
| M | `docs/DESIGN_SYSTEM.md` | Implementation status, design/architecture boundary, or review findings. |
| M | `docs/PROGRESS.md` | Implementation status, design/architecture boundary, or review findings. |
| A | `docs/R4_REVIEW.md` | Implementation status, design/architecture boundary, or review findings. |
| A | `docs/r4-evidence/README.md` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/admin-1440-media.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/admin-1440-overview.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/admin-390-cms.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/admin-390-gallery.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/admin-390-overview.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/before-bn-390-home.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/before-en-1440-home.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-1024-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-1440-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-320-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-360-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-390-checkout.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-390-products-patali.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-390-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/bn-768-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/contrast.json` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-1024-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-1440-products-patali.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-1440-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-320-confirmation.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-320-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-360-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-390-drawer.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-390-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/en-768-top.png` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/resources-desktop.json` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `docs/r4-evidence/resources-mobile.json` | Actual browser evidence, provenance, or measured resource/contrast sample. |
| A | `public/fonts/README.md` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/dm-sans-LICENSE.txt` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/dm-sans-latin-400-normal.woff2` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/dm-sans-latin-500-normal.woff2` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/dm-sans-latin-600-normal.woff2` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/hind-siliguri-LICENSE.txt` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/hind-siliguri-bengali-400-normal.woff2` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/hind-siliguri-bengali-500-normal.woff2` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/hind-siliguri-bengali-600-normal.woff2` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/libre-caslon-display-LICENSE.txt` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `public/fonts/libre-caslon-display-latin-400-normal.woff2` | Self-hosted brand font subset, original license, or asset provenance. |
| A | `tests/e2e/r4-audit.spec.ts` | Real responsive/interaction regression checks or updated translated labels. |
| A | `tests/e2e/r4-design.spec.ts` | Real responsive/interaction regression checks or updated translated labels. |
| M | `tests/e2e/storefront.spec.ts` | Real responsive/interaction regression checks or updated translated labels. |
