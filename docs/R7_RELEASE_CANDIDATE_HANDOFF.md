# R7 Release Candidate Handoff

Date: 2026-11-09 (Asia/Dhaka)

## Release-candidate identity

- Engineering baseline: R7G `a7e3fc2bc1ddce7cca19f1bf266e6dd5bac09007`
- Accepted R7H implementation checkpoint: `65f691b07c866cbf434009bce2f7d7ba5a946868`
- Accepted implementation Actions run: `42570317134`
- Branch: `feat/r7h-final-engineering-audit-20261109`
- Engineering classification: **ENGINEERING RELEASE CANDIDATE VERIFIED**, subject to a green documentation-only final exact-HEAD run.
- Public production status: **NOT APPROVED / NOT CLAIMED**

Implementation run:
https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42570317134

## What the candidate contains

The candidate integrates the verified R1–R7G application state and adds R7H audit controls without changing runtime commerce business logic.

R7H itself adds:

1. final-branch CI triggering and integrated R7/R7H focused invariants;
2. a fail-closed full development dependency advisory classifier while preserving the independent production audit;
3. expanded private owner-review evidence covering tracking, inventory and order verification/dispatch;
4. exact Git SHA / route / viewport / scenario / Axe metadata in the owner-review manifest;
5. final audit, requirement matrix and release-candidate handoff documentation.

Migrations 001–016 remain untouched.

## Fresh engineering acceptance

Exact source `65f691b07c866cbf434009bce2f7d7ba5a946868` passed:

- focused R7/R7H: 45/45;
- Unit/API: 269/269;
- TypeScript and ESLint;
- isolated production build;
- startup refusal and isolated HTTP positive control;
- production dependency audit: 0 vulnerabilities;
- exact known dev-only moderate advisory classification;
- owner-review/Axe lifecycle;
- privileged MFA browser;
- 16 focused login/registration/checkout/admin E2E;
- 4 R7D tracking E2E;
- 8 R7G interaction E2E;
- full desktop: 87 passed / 3 intentional skips;
- full mobile: 87 passed / 3 intentional skips;
- disposable PostgreSQL migration/concurrency/backup-restore;
- R7B review/commerce concurrency.

## Private owner-review package

Artifact:
`r7h-owner-review-65f691b07c866cbf434009bce2f7d7ba5a946868`

- ID: `13652963330`
- Size: 13,734,682 bytes
- Digest: `sha256:71cec00f3ba33e35c5f06c2f773735df0aca0c0e23419c5aa4bf7f0f9c043f39`
- Seven-day retention
- Source SHA is embedded in evidence manifest
- No external browser requests were allowed

Artifact URL:
https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42570317134/artifacts/13652963330

The package contains genuine browser-rendered synthetic review states for:

- English storefront;
- Bengali mobile storefront;
- catalogue empty state;
- product detail;
- product-to-bag motion on desktop/mobile;
- bag/cart;
- guest checkout;
- order confirmation;
- customer account;
- private order tracking;
- admin loading/recovery error;
- admin overview;
- admin products;
- admin inventory;
- admin order verification and courier-dispatch boundary.

This is downloadable private evidence, not a public interactive staging URL.

## Performance handoff

No R7H runtime app component changed relative to the accepted R7G implementation. Fresh CI still measured:

- R7E/F baseline gzip JS: 330,877 bytes;
- candidate gzip JS: 332,344 bytes;
- delta: +1,467 bytes / +0.443%;
- 12 chunks in both builds.

No animation/3D framework was added.

## Security handoff

Production dependencies are clear in the fresh audit.

The development tooling tree currently carries the known moderate `GHSA-g3hv-75wg-m249` minimatch advisory through the current TypeScript ESLint toolchain. R7H records this explicitly and fails for an unexpected advisory, changed severity/identity, production exposure or escape from the exact dev-only tree. Do not use `npm audit fix --force` casually; review the upstream compatible upgrade when available.

Do not interpret the internal test suite as an external penetration test.

## Gate A — engineering verification

**Status: VERIFIED**

Engineering evidence currently supports:

- source correctness under the tested application boundaries;
- authentication/RBAC/MFA regression;
- order/inventory/COD concurrency;
- courier unknown-outcome safety;
- tracking privacy;
- migration and disposable backup/restore;
- browser accessibility regressions;
- SEO noindex/release hygiene;
- bundle-growth measurement;
- synthetic owner-review evidence.

## Gate B — owner/business verification

**Status: OPEN — owner action required before launch**

Owner must review and approve at minimum:

- real product catalogue and final stock values;
- product prices, procurement costs and margins;
- genuine photographs and rights/accuracy;
- all product source, quality, packaging and storage claims;
- mustard-oil source/package truth, actual stock, cost, shipping weight and sale authorization;
- any litre/piece pricing semantics before activating non-mass products;
- delivery areas, final charges, delivery timing and hub configuration;
- returns/refund wording;
- privacy/retention/deletion policy wording;
- terms/conditions and customer-contact details;
- any marketing copy that may imply unsupported freshness, chemical-free, organic or origin claims.

Mustard oil should remain draft/non-orderable until those decisions are complete.

## Gate C — external infrastructure verification

**Status: OPEN — separate approval/evidence required**

Before production launch verify, in the actual production environment:

- protected staging/hosting;
- HTTPS/TLS/HSTS and reverse-proxy behavior;
- production environment variables and startup safety;
- actual Supabase database roles, grants and RLS;
- production Supabase backup policy, restore evidence and RPO/RTO;
- production MFA encryption keys/invites/recovery/rotation ownership;
- real domain and canonical base URL;
- domain indexing/sitemap decision;
- live courier contract/API credentials and operational reconciliation process;
- live notification/payment providers if later enabled;
- monitoring/alerting/log retention;
- protected branch/release approval controls;
- external security review if required;
- manual NVDA/VoiceOver/TalkBack, browser zoom and physical-device accessibility acceptance.

No R7H step activated or modified these external systems.

## Release procedure after owner approval

A future production-release action should be a separately authorized operation. At that point:

1. confirm owner/business gate B;
2. provision and verify protected staging;
3. verify production infrastructure gate C without printing secrets;
4. verify migration state/checksums before any migration action;
5. run exact release commit CI;
6. run production-like staging smoke/accessibility/security review;
7. obtain explicit owner release approval;
8. only then perform the separately authorized production deployment/indexing/provider steps.

Do not merge/deploy solely because this R7H engineering candidate is green.

## Immediate next stage

The correct next activity is **owner review + external staging/infrastructure verification**, not R8/R9 feature development or live-provider activation.

The final branch documentation tip must itself pass exact-HEAD CI before the R7H milestone is closed.
