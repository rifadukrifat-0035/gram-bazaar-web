# R5 requirements and completion matrix

Baseline: merged R4 `bfb11a3993ba7cfd05f31e7e59e249a3339cc4e8`.
The original 34-section specification and R4 presentation remain authoritative.
This matrix is updated at validated package checkpoints; planned work is not completion.

| Requirement | Classification | Implementation / evidence / remaining action |
| --- | --- | --- |
| Bilingual storefront, COD, authoritative prices, bulk reservations, private tracking | Already implemented and retained | Existing unit/API and browser regressions; R4 editorial presentation retained. |
| Media library, primary/gallery save, CMS conflict protection | Already implemented and retained | Existing R3 suites retained; no media deletion or provider replacement. |
| Customer accounts, legacy saved-address strings, order history, manual shipment and COD states | Already implemented and retained | R5 extends rather than duplicates these APIs. |
| Deterministic guest/account merge, revisioned replacement, account isolation | Implemented in R5 | Migration 006, cart service, scoped browser drafts, explicit conflict reload; max quantity per product/weight, never additive login merges. |
| Cart reconciliation and current-price owned-order reorder | Implemented in R5 | Current public catalogue checks; never creates orders automatically; missing/changed items require review. |
| Legacy address edit/select/manual override, bilingual search suggestions and related products | Implemented in R5 | Native controls; text addresses preserved; current metadata only, no invented rankings. |
| Recently viewed products | Implemented in R5 | Eight bounded public product IDs stored only in this browser; visible catalogue references only; explicit clear action; no analytics or account data. |
| Product quantity configuration, inventory adjustments, quarantine and aging visibility | Implemented in R5 | Migration 007; 66 unit/API and 14 focused browser checks passed; shared bulk grams, explained/idempotent movements, capped returned receipts and owner-approved resale. |
| Preorder fulfillment/stock/COD policy | Requires a business policy decision | Disabled by default; no unbacked preorder promises. |
| Automatic COD reservation expiry | Requires a business policy decision | OFF; no automatic cancellation or release. |
| Configurable delivery restrictions and manual courier histories | Implemented in R5 | Migration 008; 72 unit/API and 32 delivery/inventory/storefront browser checks passed, with typecheck/lint/build. Shared quotes, explicit restrictions, manual histories and private tracking projection. |
| Verified administrative geography and licensed dataset | Blocked with a specific technical reason | Current authoritative source/license could not be verified in the restricted environment. Manual district/upazila entry is retained; no invented/incomplete blocking dataset. |
| Live Steadfast/Pathao booking, status and authenticated webhooks | Deferred to R6 production readiness | Official specifications, approved credentials and explicit activation required; never book real parcels in this task. |
| Durable business events/outbox, retry worker, bilingual templates and admin center | Implemented in R5 | Migration 009; 79 unit/API and 2 focused browser cases passed; external providers remain disabled. |
| Live email/SMS/marketing or payment | Deferred to R6 production readiness | Disabled; no sending, marketing, payment collection or provider activation authorized. |
| Paginated orders/customers, filtered finance, CSV contents and invoice | Implemented in R5 | Migration 010 private cost snapshots, bounded keysets and SQL aggregates; 87 unit/API, 34 related regressions and 2 focused browser cases passed. |
| Complete expense/refund ledger and audited profit | Requires a business policy decision | Do not infer unavailable expense/refund records. |
| Consent-based analytics | Already implemented and retained | Sessions/page views are limited measurements, not verified visitors or real-time users. |
| Integrated six-width bilingual, authorization, PostgreSQL/concurrency and review passes | Implemented in R5 | Two consolidated self-reviews plus targeted timezone correction; 90 unit/API, 84 browser cases with six intentional project/width skips, static/build/diff gates and PostgreSQL 17.11 checks passed. |
| Production identity/MFA, hosted DB/RLS, backup/restore, security/privacy, SEO, CI/deployment and field/device accessibility | Deferred to R6 production readiness | No production database, deployment or merge authorization in R5. |

| D1–D8 | Implemented in R5 (safe local framework); live delivery blocked pending separately reviewed provider activation | Durable deduplicated events, role-scoped center, BN/EN templates, manual review sweeps, bounded leased worker, unknown-outcome quarantine; no actual email/SMS or schedule |

Final boundary evidence: both delivered/refunded-payment financial exclusion and physical delivered counts are tested; Dhaka reporting/analytics cutoffs pass under a DST-observing database timezone. Full release unit/API run: 90/90 passed. Final complete browser run: 84 passed, six intentional duplicate project/width skips, zero failures (5.2m). GitHub delivery confirmation is recorded in the final task handoff.

## Independent-review correction acceptance

| Review item | Classification | Evidence |
| --- | --- | --- |
| Shipping/shipment mandatory optimistic concurrency | Corrected; focused validation passed | Omitted/stale snapshots409; two independent browser sessions retain drafts and explicitly reconcile; native concurrent API pairs produce one200/one409. |
| Procurement-cost role boundary | Corrected; focused validation passed | Explicit staff projections, owner/admin-only cost, inventory cost-free writes preserve latest locked cost; private snapshots remain absent from public/customer responses. |
| Checkout global serialization | Corrected; actual pg.Pool validation passed | Per-submission advisory lock, sorted product/account locks, same-key retries/conflicts, no oversell/duplicate consumption/cart resurrection. |
| Outbox completion races | Corrected; focused validation passed | Expired/lost leases cannot confirm/retry or revive unknown; late timeout confirmation remains safely unknown; retry/backoff/event identity preserved. |

Full correction-release evidence and GitHub PR11 verification are recorded in
R5_REVIEW_CORRECTIONS.md and the task final report. These results supersede the
original optional-snapshot/cost projections and earlier test counts.
