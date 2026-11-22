# Gram Bazaar — Remaining architecture and development execution batches (2026-11-22)

**Authority:** [D15 unified execution baseline](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md), [gap register](STEP_3_2D15_GAP_REGISTER.md), [W03-W05 operator package](W03_W05_OPERATOR_PACKAGE.md), [release gates](RELEASE_GO_NO_GO.md). This is a deduplicated queue, not a second plan-of-record. Zero cash cost; manual-first where safe; source-only changes authorized. No real cloud, Supabase, key, customer data, payment/courier API, deployment, or main merge.

## Evidence already delivered — do not rebuild

- W00 bounded source findings and W01 strict supply-chain CI; W02 23-table runtime grants, TLS, serverless pool, RLS and courier isolation have earlier exact-head acceptance on their own SHAs (see D15 gap register).
- R6/R7 storefront, catalog, BN/EN, cart, inventory, COD, review, courier safety, MFA, privacy, accessibility and browser suites exist. Do not duplicate or replace.
- W03-W05 integrated source contracts verified at `bfe926b5cb57d04f30cfed071184a6acd2a57ce9` in GitHub Actions run [44972713833](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44972713833): both quality and disposable-postgres SUCCESS. **That is not a live/provider acceptance.**
- Subsequent validation/hosting-document edits require their **own exact-HEAD CI**; historical successes do not transfer automatically.

## Work queue — use batches instead of repeated prompts

| Batch | Workstreams | Source-only work and executable acceptance | External or owner-only closure |
| --- | --- | --- | --- |
| B1 — source contracts | W03–W05 | Strict inventory shape and service boundary, immutable migration sequence/catalog/hash checks, fail-closed staging environment parser, negative tests, CI. Preserve the 10-service source inventory and migrations 001–016. | Provider restore and hosted staging remain unverified. |
| B2 — full managed-service recovery | W03 | Per-service Auth users/MFA/session recreation, Storage metadata + file bytes/hash, Realtime publications/subscriptions, Vault and protected values re-provisioning, extensions/roles/grants and app/provider configuration; explicit supported operations, refusals, cleanup and independent restore acceptance; test synthetic adapters, key-loss/error, mismatched bytes and missing scope. Never call public-only pg_dump complete. | Owner must separately approve RPO, RTO, cadence, retention, keys, independent offsite copies and isolated real export/read-back/restore. Free plan cannot promise automatic backups. |
| B3 — migration preservation | W04 | Exact synthetic 15→23 SQL transition, immutable 001–016 catalog, negative ledger/duplicate/drift/partial failure/restart and business row preservation, isolated rollback via restored snapshot. Source tests and PostgreSQL 17. | Capture the **current** live catalog+ledger read-only after scoped approval, then independent full-project backup/restore before separately authorized live migrations. Historical 15-table inventory is not proof of today's state. |
| B4 — staging readiness | W05 | Source host adapter/build compatibility (currently Netlify Free candidate), secure runtime configuration, safe Node pg/sharp, CA/verify-full hostname, transaction pool max 1, provider permission matrix, no-index/private access design, health/rollback and no-secrets test. Full quality + Playwright + disposable PG. | Owner separately authorizes a zero-cash, synthetic-only provider account/project setup. Verify actual quota, commercial terms, access protection, deployed TLS/roles/RLS/checkout/MFA and rollback. Do not assume a passed build equals hosted success. |
| B5 — merchant, launch and operations | W06–W07 | Validate product policy/content schema, truthful claims/media rights, measured weight, shipping/COD quoting and return/failed-delivery logic. Complete operator incident, backup and customer-support checklist. Preserve disable-by-default external adapters. | Owner-approved product list/prices/stock/photos/claims, courier merchant rate/coverage/liquid policy/COD settlement, business/contact/legal texts, real restore, accessibility/device review and explicit GO of exact release SHA. |

## Completion policy

1. Fetch latest GitHub HEAD; confirm ancestry, review any concurrent branch changes.
2. Implement minimal source diff; write isolated negative and positive tests; do not touch preexisting migrations, R6/R7 behavior, lockfile/security gates or production config without a concrete finding.
3. Run full **exact-HEAD** `quality` and `disposable-postgres` jobs; inspect conclusions and any skips. No `SOURCE_VERIFIED` label until both jobs pass at the tested SHA. Record actual result in canonical continuity.
4. Distinguish **SOURCE_VERIFIED**, **OWNER_PENDING**, **BLOCKED_EXTERNAL**, **LIVE_VERIFIED**, **ACCEPTED**. An offline/synthetic success never proves actual Supabase Auth/Storage/Vault restore or protected staging.
5. Production stays **NO-GO** until W01–W07 release gates and owner authorization are met.

## Current batch checkpoint

B1 offline contract and test hardening landed on `feat/w03-w05-integrated-source-20261122` after the accepted `bfe926b5cb57d04f30cfed071184a6acd2a57ce9`. The latest CI for these **new edits is unverified**. B2 follows after exact-head CI; no real recovery is authorized.


## 2026-11-22 latest exact-HEAD evidence and three-step execution queue

**Evidence checkpoint (2026-11-22):** branch `feat/w03-w05-integrated-source-20261122` at `1759f7cb4aa8b4aa26022ba9032331e757f1e0e6`. Exact-head push run [45000584565](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45000584565) is **completed SUCCESS**. Independently inspected jobs: `quality` SUCCESS (36 steps; no failed/skipped steps) and `disposable-postgres` SUCCESS (16 steps; no failed/skipped steps). This supersedes the older *latest CI unverified* checkpoint above, but does not imply provider acceptance. The four hosting boundary tests and W05-W07 handoff at this SHA passed through the existing CI gates. No real staging, live restore, migration, merchant activation, or production GO was evidenced.

**Authoritative scope:** Continue using [D15 single plan-of-record](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md) and [canonical gap register](STEP_3_2D15_GAP_REGISTER.md); these three execution steps are a deduplicated operational queue, **not a replacement plan**. Work must fetch the newest HEAD and verify ancestry before writing, preserve migrations 001-016 and existing R6/R7/W00-W02 behavior, and avoid paid tiers, secrets, production access, cloud provisioning and `main` merge without separate precise authorization.

### STEP 1 — Recovery and preservation (B2 + B3)
- **Already verified in source:** ten-service inventory; managed-recovery synthetic adapters/refusal tests; encrypted-archive synthetic verification and readback contracts; PostgreSQL 17 synthetic 15-to-23 migration/restart/rollback; immutable migration manifests. Do not reimplement.
- **Independent source work remaining:** inspect provider-supported Auth user/MFA recovery, Storage object bytes/metadata, Realtime, Vault private re-provisioning, role/grant/extensions and provider/app configuration. Add only missing provider-specific *noncredential* contracts, explicit unsupported-operation refusals, negative tests, and verifiable operator/runbook checklists; retain independent cross-service acceptance. Do not characterize local tests as real restoration.
- **Owner/external gate:** owner must approve full recovery scope, actual RPO/RTO, cadence, retention, encrypted copies and key custodians; approve real read-only inventory/export and isolated independent restore as separate operations. Current live catalog and migration ledger may be read only with separate approval. No live migration until independently recoverable backup and a separate change authorization.

### STEP 2 — Free hosting and protected staging (B4)
- **Already verified in source:** Node.js API runtime, fail-closed production config, verified TLS/CA mode, serverless transaction pool ceiling of 1, operator credential isolation and disallow-indexing checks.
- **Independent source work remaining:** provider-specific Netlify Free compatibility assessment (modern Next.js, Node `pg`, `sharp`, image handling, TLS, env isolation, rollback), free-tier quotas and visibility controls, reproducible build/health and negative tests; Cloudflare Workers/vinext is research fallback, not a confirmed compatible deployment. Do not assume `robots.txt` or `noindex` is access control.
- **Owner/external gate:** provider/account choice and explicitly authorized, private, synthetic-data-only staging; then real deployed TLS, least-privilege/RLS, pooling, MFA, checkout, privacy, accessibility, quota failures and rollback tests. No public URL or real customer data before acceptance.

### STEP 3 — Merchant readiness, regression and release (B5 / W06-W07)
- **Already implemented:** bilingual R6/R7 storefront, cart, checkout, inventory, order review, courier safety, MFA, analytics privacy and browser regression. Avoid rewriting these.
- **Independent source work remaining:** verify the product/content validation and disable-by-default behavior for unapproved products/claims, COD and shipment quotes, returns/cancellations, support policies and incident operations. Add only missing positive/negative tests, then run fresh exact-HEAD quality and disposable-postgres plus independent end-to-end evidence.
- **Owner/external gate:** approve each merchant fact (5 L mustard-oil actual weight/packaging/stock/price and license/claims as applicable, jaggery/mango catalog, authentic images and rights, courier liquid restrictions/rates/COD settlement, business identity and support/returns/privacy terms). Test real operations only under separate provider authorization. A final exact-release-SHA GO needs engineering, merchant and infrastructure gates and explicit owner sign-off.

### Three-step completion definitions
- **Step 1 source-done:** all ten domains explicitly supported or explicitly refused with synthetic evidence; actual recoverability remains `OWNER_PENDING/BLOCKED_EXTERNAL` until measured, authorized independent restoration.
- **Step 2 source-done:** provider-targeted build/runtime tests and deployment handoff verified at exact HEAD; hosted acceptance remains `BLOCKED_EXTERNAL` until authorized private deployment and probes.
- **Step 3 source-done:** approved-unknowns fail closed, regressions pass and release packet is complete; production remains `NO-GO` until all owner and live gates pass.

**Execution rule:** Do not translate this plan into a single completion percentage without a separately weighted and evidenced task inventory. Record changed file paths, SHA, tested CI job results and failed/skipped checks after each source change. No implementation was performed by this documentation-only checkpoint.
