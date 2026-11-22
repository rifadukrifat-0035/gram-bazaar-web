# Step 3.2D.15 W00 architecture gap register

**2026-11-21 · W00 PARTIAL · W00-05/06/07 SOURCE_VERIFIED**

See the [W02 source acceptance](#2026-11-22--w02-source-acceptance) for the current W02 disposition.

See the [latest bounded acceptance](#2026-11-21--bounded-exact-head-acceptance) for the earlier exact-head W00/W01 evidence.

The audited starting commit on `feat/step-3-2d15-unified-execution-baseline-20261120` was [`e61e2ed7bb9926919658071e4ce30db8ebfc06c4`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/e61e2ed7bb9926919658071e4ce30db8ebfc06c4). The isolated checkout matched Git tree `42b1e333b692e5cc299ec5f9555a2b91a3be0913`. The [execution baseline](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md) governs workstream ordering and authority. The [work order](STEP_3_2D15_CODEX_W00_WORK_ORDER.md) governs W00 acceptance.

## Preflight and prior findings

| Item | Disposition and provenance |
| --- | --- |
| D.15 ancestry | GitHub compare showed 2 commits ahead of the work order's `9a916e78319f811ada2adbf89f0af0669fae2291`, 3 ahead of continuity's `e44d0231ceaaf8a3821de8e2238d932043446fbb`, and 6 ahead of D.14 parent `f39816132a2d1ba13d14294a953ae31afe1c9311`, with zero behind each. All six changed only the three original D.15 documents. [D.14 comparison](https://github.com/rifadukrifat-0035/gram-bazaar-web/compare/f39816132a2d1ba13d14294a953ae31afe1c9311...e61e2ed7bb9926919658071e4ce30db8ebfc06c4) |
| R6 and R7 ancestry | R6 reconciled and R7H accepted tips are ancestors, respectively 126 and 40 commits behind, with zero ahead of the audited SHA. The post-R7H delta contains staging/runtime configuration, backup/recovery, audit evidence and test work. Migrations 001–016 have no delta from R7H. At preflight, `main` was `b3f8a811152072fd23128a23940c7b33c83ac367`, 209 commits behind the feature tip. [R6](R6_FINAL_SIGNOFF_REPORT.md) · [R7H comparison](https://github.com/rifadukrifat-0035/gram-bazaar-web/compare/63cbd0f116f4c893bd86bfbcda5aa72a3cf38a5a...e61e2ed7bb9926919658071e4ce30db8ebfc06c4) |
| D.7 through D.14 | GitHub comparisons establish ancestry from D.7 `d3b8b633599993f639aa514bf1ffda293dfb8699`, D.9 `b51f028abbd5aabf280cc71c551c7295830eb8a6`, D.11 `87d9d8845a38d8fd93afb2960410ec71c1577e7d`, D.12 `7e2c5a9238e5fa6f8d062b198f804eeda7020d52` and D.13 `1f377f4864a8c7819ad8462d8a5b74e8bb06bcaf`. D.8 and D.10 are historical catalog observations. D.13 to audit input is documentation only. [Continuity](PROJECT_CONTINUITY.md) · [D.10 evidence](STEP_3_2D10_CATALOG_EVIDENCE.json) |
| Alternate staging branch | `feat/staging-db-compatibility-20261109` at `9898598e6a5d95493ecc68d3d7e230c7a350f9c8` diverged 35/35 from the audited branch, with merge base `874029dd756b36fe3d07d7599606beb5fe11fd86`. Its 2026-11-09 tip contains overlapping, alternate runtime/TLS and role design. The distinct `feat/r7h-staging-db-compatibility-20261109` tip `82ad8d77a914136bc9879634c4430468878d17e8` is an ancestor. Preserve both histories and use the alternate evidence in W02 review. [Alternate comparison](https://github.com/rifadukrifat-0035/gram-bazaar-web/compare/e61e2ed7bb9926919658071e4ce30db8ebfc06c4...9898598e6a5d95493ecc68d3d7e230c7a350f9c8) |
| Complete in source | R6 startup phase and direct-entry parity, string-only address projection, non-prefix migration refusal, isolated owner preview, upload decoding/metadata stripping, admin retry, presentation and loading fixes. R7 checkout/review, courier, reports, EN/BN/SEO, motion and owner-evidence manifest retain their implementation. R7H's early source-shape assertions and owner-preview row locator are resolved historical harness issues. [R6 findings](R6_FINAL_SIGNOFF_REPORT.md) · [R7 reconciliation](R7_BRANCH_RECONCILIATION.md) · [R7 matrix](R7_MASTER_REQUIREMENT_MATRIX.md) · [R7H material findings](R7H_FINAL_ENGINEERING_AUDIT.md#material-findings-and-disposition) |
| Historical successes only | R7H exact-head run [42575416495](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42575416495) and staging source run [42640035177](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42640035177) apply to their own SHAs. D.11 run [44180437087](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44180437087) had disposable-postgres success and quality failure at full dependency review. The staging source probes covered a Pool options object, generic local TLS, and a one-table RLS fixture. The locked driver and real application-role contract are covered by W00-04 and W00-05 below. [Staging report](STAGING_DB_COMPATIBILITY_REPORT.md) |
| Unverified external gates | Business approval, deployed ingress and DB controls, operating policy, provider access, manual accessibility, actual recoverability, legacy catalog and release authority remain open. [Go/no-go](RELEASE_GO_NO_GO.md) · [Staging](PROTECTED_STAGING_READINESS.md) · [Infrastructure](PRODUCTION_INFRASTRUCTURE_GATES.md) · [Business](BUSINESS_DATA_APPROVAL_MATRIX.md) · [Recovery decisions](STEP_3_2D14_RECOVERY_SCOPE_DECISIONS.md) |
| Obsolete findings | The staging memo's universal `max: 5` is superseded by serverless max 1, bounded long-lived mode and bounded connect/query/idle timeouts. The runtime/operator configuration separation and absence of synthetic staging checks are also superseded in source. The original CA concern is only partially addressed, as W00-04 records. D.14's example 24-hour RPO, 48-hour RTO and 7 daily plus 4 weekly retention were never adopted. [Pooling](../lib/db-connection.ts#L34-L101) · [Startup](../lib/startup-config.ts#L30-L84) · [Prior memo](PROTECTED_STAGING_READINESS.md#2-application-pool-size) · [D.14 owner direction](STEP_3_2D14_RECOVERY_SCOPE_DECISIONS.md#owner-direction-received-2026-11-20--zero-cost-prelaunch-low-traffic-mode) |

## Boundary review

| Boundary | Verified source and applicable check | Open or excluded evidence |
| --- | --- | --- |
| a. Startup, origin, headers | Production server, API and DB entries validate startup. Origin/JSON admission precedes streamed byte caps. Nonce CSP, header fallback, no-store and HSTS conditions remain. [Startup](../lib/startup-config.ts#L30-L104) · [Request](../lib/api/request.ts#L164-L196) · [Proxy](../proxy.ts#L1-L31) · [Config headers](../next.config.ts#L7-L47) · [Runtime parity tests](../tests/r6-runtime-parity.test.ts) | Deployed host and proxy behavior, W00-10. |
| b. Staff, auth, MFA and privacy | Per-request role and MFA freshness, key validation, hashed token lookup, transactional revocation and scoped export. Guest tracking requires a private token and projects public fields. [Auth](../lib/auth.ts#L38-L74) · [Revocation](../lib/api/handlers.ts#L138-L159) · [Tracking and export](../lib/api/handlers.ts#L453-L496) · [MFA tests](../tests/r6-mfa-recovery-rotation.test.ts) · [Privacy tests](../tests/r6-privacy.test.ts) | Key custody, total-factor-loss and replacement protocol, operational privacy requests and manual policy approval, W00-09/W00-10. |
| c. Catalog, availability and price | Public projection excludes draft/discontinued products. Checkout requires active status and supported pricing unit. Draft 5 L mustard oil remains zero stock with unknown shipping weight. [Catalog](../lib/catalog.ts#L2-L13) · [Order validation](../lib/orders.ts#L60-L109) · [Seed](../lib/seed.ts#L104-L114) · [EN/BN catalog tests](../tests/r7ef-catalogue-language.test.ts) | Owner-provided stock, rates, photos and claims, W00-09. |
| d. Cart, guest checkout and COD | Versioned cart locks the account row, and checkout binds prior receipt to fingerprint and identity. Shipment charges and totals are recomputed from locked server data. Online payment adapter refuses. [Cart](../lib/cart.ts#L41-L72) · [Checkout](../lib/orders.ts#L27-L76) · [Totals](../lib/orders.ts#L110-L149) · [Payment](../lib/integrations.ts#L46-L49) · [Shopping tests](../tests/r5-shopping.test.ts) | Contractual delivery costs and COD settlement, W00-09. |
| e. Inventory, review and cancellation | Sorted product locks and one transaction cover reservations, events and cart revision. Review revision, actor and row locks fence approval/release/dispatch. [Orders](../lib/orders.ts#L169-L242) · [State changes](../lib/orders.ts#L245-L417) · [Inventory](../lib/inventory.ts#L38-L166) · [Native commerce/review verifier](../scripts/verify-r5-review-postgres.mjs) | Peak hosted connection pressure and restored legacy data invariants, W00-08/W00-10. |
| f. Courier and integration isolation | Command receipts, revision/lease fencing, unknown-result quarantine and independent reconciliation remain. Live courier, email/SMS and online payment activation remain disabled. [Dispatch](../lib/courier-dispatch.ts#L372-L556) · [Reconciliation](../lib/courier-dispatch.ts#L568-L879) · [Integration defaults](../lib/integrations.ts#L29-L49) · [Recovery tests](../tests/r7c-recovery.test.ts) | Merchant-specific entitlement, rates and operating drill, W00-09. |
| g. PostgreSQL, migration and RLS | Pool reuse, bounded limits, startup credentials separation, transactions, checksum/prefix validation, read-only readiness, and RLS/revokes. [Pool](../lib/db-connection.ts#L34-L138) · [DB](../lib/db.ts#L20-L121) · [Ledger](../lib/migration-plan.ts#L44-L105) · [RLS](../migrations/003_security.sql#L63-L77) · [Readiness](../lib/readiness.ts#L6-L43) | CA handoff, runtime role contract and first-connect recovery, W00-04 through W00-06. Provider checks and legacy catalog, W00-08/W00-10. |
| h. Logs, rates and PII | Event logs use a fixed field set. Rate counters are atomic PostgreSQL writes keyed by hash. Privacy retention is a count-only preview. Analytics ingestion is a separate input boundary. [Request events](../lib/request-events.ts#L13-L31) · [Limits](../lib/auth.ts#L69-L74) · [Ingestion](../lib/api/handlers.ts#L626-L640) · [Retention](../lib/retention-preview.ts#L2-L24) | Analytics allowlist and provider-side log retention, W00-07/W00-10. |
| i. Media and storage | Owner/admin upload, byte/pixel/native concurrency/time bounds, actual decode, metadata removal, public-by-reference DB images with one-day cache and image fallback. [Upload](../lib/api/handlers.ts#L923-L944) · [Processor](../lib/media-image.ts#L18-L93) · [Delivery](../lib/api/handlers.ts#L111-L123) · [Provenance](../lib/product-image.ts#L16-L43) · [Media tests](../tests/r6-media-security.test.ts) | Rights, provider object storage if chosen, quota, retention and recovery, W00-09/W00-10/W00-12. |
| j. Backup and recovery | Real `--backup` refuses. The public scope explicitly reports incomplete Supabase recovery. Synthetic archive and Drive contracts check authenticated ciphertext, access and read-back. [Operator](../scripts/backup-operator.ts#L1-L28) · [Scope](../lib/backup-scope.ts#L1-L14) · [Drive contract](../lib/backup-drive.ts#L48-L150) · [Disposable acceptance](STEP_3_2D9_RECOVERY_ACCEPTANCE.md) | Auth, Storage metadata/bytes, Realtime, Vault, operator custody, real restore and independent copy, W00-08. |
| k. Dependencies and CI | Strict classifier and separate production audit retained. Locked inventory reports dev-only picomatch 2.3.2/4.0.7 and unresolved advisory. Workflow filters omit D.15. [Audit script](../scripts/review-r7h-dependency-audit.mjs) · [Inventory test](../tests/picomatch-inventory.test.mjs) · [Workflow](../.github/workflows/r6-verification.yml#L1-L22) | W00-01 through W00-03. |
| l. Web, mobile and accessibility | EN/BN flow and noindex remain. Bag animation is decorative and independent of cart state. Reduced-motion, keyboard/focus and Axe have approved synthetic coverage. [Motion](../components/presentation/BagMotionLayer.tsx#L17-L49) · [Reduced-motion CSS](../app/globals.css#L2288) · [Axe](../tests/e2e/r6-axe.spec.ts) · [Mobile harness](../playwright.config.ts) · [Robots](../app/robots.ts) | Manual assistive technology, zoom and physical devices, W00-11. |
| m. Hosting and resource limits | Node route runtime, local liveness, readiness without DDL, noindex, warm-worker pool bounds and measured historical R7 JS growth. [Runtime](../app/api/%5B...path%5D/route.ts#L8-L25) · [Readiness](../lib/readiness.ts#L6-L46) · [R7H performance](R7H_FINAL_ENGINEERING_AUDIT.md#performance) | Actual host, rollback, free limits and observability, W00-10/W00-12. |

## Findings in dependency order

| ID | Boundary | Severity and class | Evidence | Expected invariant | Observed behavior | Affected user scenario | Scope and free-only cost | Minimal remediation | Confidence | Gate | Proof required | State | Owner approval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W00-01 | CI audit | High · confirmed control defect | [Audit](../scripts/review-r7h-dependency-audit.mjs) · [Regression](../tests/r7h-dependency-audit.test.ts) | Failed or incomplete advisory queries fail closed | The starting wrapper read npm error JSON as an empty result and emitted PASS; deterministic regression failed before the change | Release reviewer can receive a false clean result during an npm outage | Source only, zero cash | Require completed v2 report and consistent counts; refuse a failed invocation with zero entries. Retain existing severity and allowlist rules | High | W00/W01 | Error JSON, absent metadata and failed clean result rejected; valid clean accepted and High refused | SOURCE_VERIFIED | Source authorized |
| W00-02 | Dependency supply chain | Advisory status correction; exact-head security checks still required | [Official withdrawn GHSA](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) · [Lock inventory](../scripts/report-picomatch-dependency.mjs) · [Strict audit](../scripts/review-r7h-dependency-audit.mjs) | No unresolved High/Critical in release audit; reproducible exact-head checks | GitHub's official GHSA now states **WITHDRAWN 2026-11-18** because it was judged not a security issue; locked dev-only picomatch 2.3.2/4.0.7 remain present. Original investigation was recorded before withdrawal was confirmed. | Old W01 blocker no longer applies **for this GHSA alone**, both audit results are recorded below | W01 security review; zero-cash | Preserve strict npm audit and dependency versions, recheck official status and exact-head CI without bypass or forced upgrade | High confidence in advisory status from official GHSA as of 2026-11-21 | W01/W07 | Run lock inventory, strict full + production npm audits and both GitHub Actions jobs at exact source SHA | SOURCE_VERIFIED (W01) | No suppressed audit, no lockfile changes, no production GO |
| W00-03 | CI evidence | High · verification gap | [Workflow triggers](../.github/workflows/r6-verification.yml#L1-L22) · [Starting Actions result](https://api.github.com/repos/rifadukrifat-0035/gram-bazaar-web/actions/runs?head_sha=e61e2ed7bb9926919658071e4ce30db8ebfc06c4) | Required job conclusions tied to the exact feature tip | Initial D.15 branch omitted from push filters. Exact-branch filter entry was later added in commit `b5250bebb2135785c23656cdb87edd03d9dfbded`; both exact-head push jobs passed as recorded below | Maintainer cannot independently certify W00 or exact-head quality | Workflow decision, zero cash assumed within existing quota | Exact branch filter already added, no other workflow or audit modification; verify Actions jobs for the resulting SHA | High | W00/W01 | Fetch exact-head run ID and inspect quality and disposable-postgres jobs, including skips or gates | SOURCE_VERIFIED | Trigger approval given and committed; inspect push-run status |
| W00-04 | PostgreSQL TLS | High · confirmed control defect | [Input requirement](../lib/startup-config.ts#L53-L84) · [Pool options](../lib/db-connection.ts#L82-L102) · [Existing test](../tests/staging-compatibility.test.ts#L32-L47) · [Alternate fix](https://github.com/rifadukrifat-0035/gram-bazaar-web/blob/9898598e6a5d95493ecc68d3d7e230c7a350f9c8/lib/db-runtime-config.ts#L96-L125) | The configured CA and TLS minimum reach each pg client | With locked pg 8.23.1, Pool retains the explicit SSL object but Client merges URL parsing on top; required `sslmode=verify-full` produces empty client SSL options. Observed with an offline Client construction only | Private-CA staging could refuse valid DB connections; explicit trust settings are lost for checkout/admin/ready | W02 core runtime / TLS, zero cash synthetic proof | Implemented minimal production driver-handoff validation of sslmode=verify-full and removal of only sslmode before pg parsing; explicit CA/hostname/minimum TLS retained | High for source/driver; real chain unverified | W02/W05 | New tests assert pg Client's effective SSL options, reject missing/weaker/duplicate sslmode, preserve safe parameters. Execute exact-head isolated checks and independently approved TLS handshake rehearsal before live acceptance | SOURCE_VERIFIED | GitHub Actions run 44845924118 confirmed staging TLS tests SUCCESS and disposable-postgres SUCCESS; Codex reported locked pg Client and focused tests passing. Full quality failed on Bengali gallery color contrast, not TLS |
| W00-05 | PostgreSQL role isolation | High · correction under verification | [Runtime identity](../lib/db-connection.ts) · [Readiness](../lib/readiness.ts) · [Courier safety](../lib/courier-safety.ts) · [Native role verifier](../scripts/verify-staging-roles-postgres.mjs) | Application operations run under a least-privilege identity subject to RLS | Readiness compares a live migration digest. Courier operations verify complete visibility for the order and replay key | Missing evidence or policy drift blocks unsafe operations | Source-only disposable PostgreSQL proof aligned with W02/W05 | Retain tested readiness and courier scope contracts | High, both original failures reproduced on PostgreSQL 17 | W02/W05 | Guest checkout, reservation, order review, courier booking and cancellation, replay and role isolation | SOURCE_VERIFIED | Live activity requires separate authorization. |
| W00-06 | PostgreSQL availability | High · confirmed source defect | [Warm promise cache](../lib/db.ts#L19-L55) · [Readiness](../lib/readiness.ts#L9-L46) | A failed first connect is reported and later requests can recover safely | Prior baseline cached a rejected initialization promise; source patch now awaits and invalidates only the identical failed attempt | Warm worker can remain unready after a transient DB failure or a Free-plan pause/resume | W02 core DB lifecycle, zero cash synthetic proof | Invalidate only the same rejected initialization promise after pool cleanup. Share pending attempts and keep validation before reuse | High for source | W02/W05 | Concurrent first attempt fails once; later requests share one successful retry; invalid config still refuses | SOURCE_VERIFIED | Narrow source-only change and deterministic test committed; exact-head checks passed |
| W00-07 | Analytics and retention | Medium · confirmed input minimization gap | [Browser consent and API call](../components/Storefront.tsx#L131-L145) · [Event ingestion](../lib/api/handlers.ts#L626-L640) · [Retention preview](../lib/retention-preview.ts#L2-L24) | Analytics storage contains only approved anonymous dimensions | Previous source accepted caller-supplied bounded path/source strings. Current source projects both before browser transmission and again before database insertion to finite anonymous groups | Operator data can contain unexpected strings; tracked-file and request-log scans do not establish data-store minimization | W02/W06 data-policy and reporting behavior, zero cash | Candidate source-only finite route groups and referrer categories implemented; approve taxonomy and historical cleanup separately | High for accepted shape; data presence unverified | W02/W06 | Synthetic API positive supported events and rejection/projection of unexpected path/source text; privacy review | SOURCE_VERIFIED | Taxonomy and historical cleanup require owner review; no real data changed |
| W00-08 | Backup and legacy data | High · external gate and historical limitation | [D.11 migration design](STEP_3_2D11_MIGRATION_DESIGN.md) · [D.12 checklist](STEP_3_2D12_RECOVERY_SCOPE_APPROVAL.md) · [D.14 decision record](STEP_3_2D14_RECOVERY_SCOPE_DECISIONS.md) | Demonstrable recovery of approved data and services before live migration | Historical legacy public 15 versus target 23; detailed live definitions, counts, ledger, approved scope and real restore evidence remain absent. Public dump excludes managed services and object bytes | Owner cannot verify recovery after loss, failed migration, offsite deletion or missing key | W03 before W04, zero cash target; free quotas unverified | Approve scope and RPO/RTO/retention/cadence, rehearse encryption/read-back/restore and independent key/copy recovery, then separately reconcile current catalog and ledger | High for evidence limits | W03/W04/W07 | Isolated restore acceptance across schema/ACL, private integrity summaries and active Auth/Storage/Realtime/Vault or signed exclusions | OWNER_PENDING | Separate approvals for each live action and key/copy/provider step |
| W00-09 | Business and fulfillment | High · external gate | [Business matrix](BUSINESS_DATA_APPROVAL_MATRIX.md) · [Provider gates](PRODUCTION_INFRASTRUCTURE_GATES.md#courierprovider-gates) | Sellable listings, costs, COD, fulfillment, privacy and public claims are owner-approved | Synthetic values and draft product status; actual courier account, weight, terms and public/business policy remain open | Buyer sees inaccurate claims or charges, or merchant cannot fulfill | W06, zero cash for review | Approve real product/copy/media/price/stock/weight and policies; drill manual fulfillment and separately review any provider activation | High | W06/W07 | Signed evidence for each applicable business matrix row and owner-reviewed COD/return drill | OWNER_PENDING | Business and provider approvals |
| W00-10 | Protected staging and hosting | High · unverified external gate | [Protected staging](PROTECTED_STAGING_READINESS.md) · [Infrastructure](PRODUCTION_INFRASTRUCTURE_GATES.md) | Actual free-tier host, protected access, runtime/DB config and operations match source assumptions | No approved staging, provider TLS/grants, reverse-proxy/HSTS, retention/access, quotas, monitoring or rollback evidence | Hosted customers or staff could face unavailable or incorrectly protected routes | W05 after applicable W01–W04 gates; validate zero cash with provider | Approve protected synthetic target, verify current free-plan eligibility, host/CA/pooling/roles, deploy only under separate authorization and exercise logs/rollback | High for evidence limits | W05/W07 | Exact release SHA protected synthetic staging acceptance and operational smoke/negative probes | OWNER_PENDING | Staging, resources, secrets, DNS/deployment separately authorized |
| W00-11 | Accessibility | Medium · external acceptance | [Historical R7H accessibility](R7H_FINAL_ENGINEERING_AUDIT.md#accessibility-and-ux) · [Automated Axe](../tests/e2e/r6-axe.spec.ts) | Physical devices and assistive technology support key EN/BN paths | Automated evidence does not cover manual assistive technology or physical device acceptance | Shopper/merchant relying on device or assistive technology cannot complete a journey | W05/W07, existing devices and free screen readers | Record manual zoom, keyboard, NVDA/VoiceOver/TalkBack and physical device acceptance for approved staging | High | W05/W07 | Owner/manual results on exact release SHA | OWNER_PENDING | Protected staging and acceptance approval |
| W00-12 | Capacity | Informational · nice-to-have at measured threshold | [Catalog query](../lib/catalog.ts#L2-L13) · [Media cache](../lib/api/handlers.ts#L111-L123) · [Retention preview](../lib/retention-preview.ts#L2-L24) · [Scaling policy](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md#scale-trigger-policy) | Keep catalog latency, connections, storage/egress and retained data within measured capacity | Public catalog reads the active assortment in one request; media is in PostgreSQL; there is no approved retention schedule or observed production capacity measurement | Larger assortment or media traffic can consume free quota; growth has not been measured | Current single Node application, low traffic, zero cash | Measure first; when limits are observed, review pagination, caching, media footprint and owner-approved retention | High for source; no capacity forecast | W02/W03/W05 | Synthetic size/load profiles plus separately approved hosted measurements when triggered | DEFERRED | Source measurements authorized; external access and retention execution separately gated |

The very-low-traffic design assumption is approximately 5–7 visitors per week or fewer before launch. No live traffic or size was measured. Reassess at the first real order or retained personal data, sustained request or connection pressure, media/egress/DB quota pressure, pause-related availability incidents, failed recovery drills or new staff/integrations. Current safeguards, COD and manual-first operating boundaries remain necessary at that volume. [Owner direction](STEP_3_2D14_RECOVERY_SCOPE_DECISIONS.md#owner-direction-received-2026-11-20--zero-cost-prelaunch-low-traffic-mode)

## Verification

Local checks were run using Node 24.22.1 and npm 11.9.0 against implementation [`1d8f000a6316262a0b121854d65259007f131adc`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/1d8f000a6316262a0b121854d65259007f131adc), with source tree `777d50fce313756553ee11b5870a1a48076ee11b`. The exact tree was independently reproduced from local Git objects. GitHub returned zero Actions runs and zero check runs at the starting and implementation SHAs. The subsequent documentation checkpoint carries the same executable tree and does not change the CI trigger. The final published SHA and its Actions status are recorded in the delivery report.

| Check | Result |
| --- | --- |
| `npm ci` | PASS, 378 packages installed from the lockfile. Initial default-environment attempts failed with resolver/proxy trust errors. The retry used the system CA with verification enabled. |
| Unit/API `npm test` | 337 passed, 0 failed, 0 skipped. Includes startup, security/RBAC/MFA/privacy, catalog, shopping, review, courier, media, backup and recovery. |
| Strict audit regression | 2 passed, 0 failed, 0 skipped. Baseline reproduction produced a false PASS on registry-error JSON and failed the regression. |
| Tracked secret scan, dependency floors and lock inventory | PASS. Picomatch inventory 3 passed, 0 failed, 0 skipped. Installed tree independently confirmed both dev versions with `npm ls picomatch --all`. |
| `npm audit --omit=dev` | PASS, 0 vulnerabilities returned. |
| `node scripts/review-r7h-dependency-audit.mjs` | Exit 0, only the pre-existing moderate dev-only GHSA-g3hv-75wg-m249 chain returned. This is the npm response for that run. Official GitHub High picomatch evidence remains unresolved. |
| TypeScript, ESLint, isolated `next build` | PASS. Build used `ci-preview.example.invalid` and a synthetic loopback DB URL with no DB listener. |
| Built startup and config-only TLS | PASS. Built unsafe configurations refuse and the valid synthetic config reports liveness with DB readiness false. Generic loopback TLS passed trust, wrong-host and untrusted-CA checks. Locked-driver CA propagation independently failed without a DB connection, W00-04. |
| Disposable native PostgreSQL 17.11 | Six verifiers passed. Identity/revocation, R6 migration/checksum/dump/restore, synthetic backup, recovery reconciliation (17 passed, 0 failed/skipped, manifest matched), R5/R7 commerce/courier concurrency and the one-table staging role check. Containers used `--network none`. |
| Isolated owner-preview | 1 passed, 0 failed, 0 skipped with bundled harness and system Chromium. It exercised bilingual storefront, synthetic commerce, admin recovery and Axe evidence. |
| Focused isolated Playwright | Desktop 5 passed, mobile 4 passed and privileged MFA 1 passed. Zero failures or skips in these focused runs. The mobile rerun included the CMS concurrency case affected by the first run's trace error. |
| Complete browser sweeps | Desktop interrupted after 15 passed, 3 skipped, 1 interrupted and 71 unrun. A partial mobile attempt had 1 passed, 1 harness trace ENOENT, 1 interrupted and 87 unrun. The CLI retry used distinct output directories and separate lifecycles; complete sweeps remain unverified. Manual accessibility is still owner-gated. |
| GitHub Actions | No exact-head run ID or job conclusions available. Historical run jobs were independently retrieved for the SHAs in preflight. |

W00 exercised synthetic inputs and disposable PostgreSQL. No real Supabase access, migration, backup, restore, credential inspection, Drive/Bitwarden operation, deployment, paid service, cloud resource change or main update was performed. Final diff review covers the audit script and regression test plus W00 documentation. Commerce source, migrations 001–016, backup operator/workflow, dependency lockfile and existing CI triggers remain byte-identical to the audited starting tree.

**Historical 2026-11-20 action (completed):** Obtain the owner's decision on the exact-branch CI trigger in W00-03.

## 2026-11-20 verification checkpoint after W00-03

- GitHub exact branch head verified: `b5250bebb2135785c23656cdb87edd03d9dfbded`; its parent is `2fc2dd7570455806621535f467e7ab8400b8c3db`.
- Compare shows **one-line addition** to `.github/workflows/r6-verification.yml` only: exact feature branch `feat/step-3-2d15-unified-execution-baseline-20261120` added under `on.push.branches`. Existing verification jobs, strict dependency advisory gate and audit wrapper unchanged in that commit.
- GitHub combined commit statuses returned no entries; the connector's `fetch_commit_workflow_runs` returns **PR-triggered workflow runs only** and also returned no entries. Neither observation proves a push-triggered run was absent. **CI remains UNVERIFIED**, not PASS and not conclusively NOT_RUN. Inspect the exact Actions run from GitHub UI or a push-run listing with its head SHA before acceptance.
- Risk dependency order for W02: **W00-04 TLS driver handoff first** (certificate controls may not reach pg Client); **W00-05 full effective-role policy** before hosted runtime testing; **W00-06 rejected-promise cache lifecycle** next; **W00-07 analytics dimensions** after an approved finite taxonomy. Every runtime change requires separately scoped owner approval and before/after isolated regression evidence. None of these source defects has been modified by this checkpoint.
- Before W00 can close, confirm exact-head `quality` and `disposable-postgres` outcomes, preserve unrelated historical features, and record interrupted full browser sweeps honestly. W01 picomatch advisory remains blocking.

## W00-04 approved source patch checkpoint (2026-11-21)

- Owner specifically approved **W00-04 only**. Source patch commit `e8508d232e7901d4f9feecca348e3919988128e2` changes only `lib/db-connection.ts`. Test commit `ca2b40018d6c5929ffe182ca76e135735ea94ec4` changes only `tests/staging-compatibility.test.ts`.
- Production ingress still requires the single URL parameter `sslmode=verify-full`. Before handing the URL to the locked `pg` driver, the runtime constructor removes **only** `sslmode` to prevent overwriting the explicit `ssl: {ca, rejectUnauthorized:true, servername, minVersion:"TLSv1.2"}`. Other URL components and whitelisted parameters are retained. Nonproduction behavior stays unchanged.
- The test now inspects the **actual `new Client(config).connectionParameters.ssl`** as well as Pool options. It also asserts missing/weaker/duplicate mode refusal and preservation of other allowed query parameters. Existing TLS/security tests and startup checks remain.
- Upstream driver documentation: https://github.com/brianc/node-postgres/blob/master/docs/pages/features/ssl.mdx — SSL options can be overwritten when `sslmode` appears in a connection string.
- **Verification:** source and regression test code committed, but this chat's container has neither the private checkout nor installed `pg`; the exact pinned dependency, isolated tests, Node/TypeScript/lint/build and both GitHub Actions jobs have **not been executed or verified** here. A green outcome is not claimed. Do not activate live connections before a separately approved isolated TLS handshake test.
- **Scope:** W00-05 effective-role checks, W00-06 rejected-promise lifecycle and W00-07 analytics handling were untouched. No database, backup, secrets, cloud resource, migration, deployment, main merge or paid service action.
- **Next verification:** run `node --import tsx --test tests/staging-compatibility.test.ts`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` where environment permits; preserve the existing full audit and native disposable PG CI gates. Confirm actual exact-head `quality` and `disposable-postgres` results. W00/W02 remain partial until evidence arrives.

## 2026-11-21 — W00-04 acceptance and scoped W00-A11Y-01

**W00-04:** SOURCE_VERIFIED at `78b1640f0f7e05e039299ddc23ddfaff1d736e09`. GitHub run [44845924118](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44845924118) completed `disposable-postgres` SUCCESS; `quality` TLS negative tests, unit/API, TypeScript, ESLint, build and security audit steps SUCCESS before the **full desktop Axe failure**. Codex separately reported locked `pg@8.23.1` Client verification, 10/10 targeted, 45/45 focused, 339/339 unit/API, loopback TLS and six native PostgreSQL verifiers. Historical local-only documentation commit `565f977c895b8cf50591501c619bfb2a77ad8df5` is **not on remote GitHub**. Its byte-for-byte contents were not available here; report and independently fetched GitHub evidence were reconciled in this canonical record without force-push or fabricating a merge.

**W00-A11Y-01 (owner-approved separate source-only task):**
- **Confirmed failing gate:** same run's desktop `tests/e2e/r6-axe.spec.ts` detected `color-contrast` `serious` on `/bn/products/patali`, targets `.gallery-caption`, `.gallery-caption > span`, `.product-gallery > small`. Desktop sweep 86 passed / 1 failed / 3 skipped; mobile skipped after failure.
- **Source causal evidence:** `components/presentation/EditorialMotion.tsx` animates `main > section`, including `section.product-detail`, from ancestor opacity **0.82** to 1 for 480ms. `app/editorial.css` gallery has a solid surface and text colors `#845023` (caption) and `#58665b` (muted small), surface `#fffcf5`. Static contrast calculations yield approx **6.50:1** and **5.91:1** respectively; 0.82 alpha over the same surface yields approx **4.32:1** and **3.96:1**, lower than WCAG AA 4.5:1. This is a modeled transient mechanism strongly matching the exact CI target selectors; it is not yet a before-fix browser-computed proof.
- **Diagnostic:** `tests/e2e/gallery-contrast.spec.ts` added in `a5d3ea470e9e8371b3497b95775e9eb851a914fa`, captures computed colors, background, ancestor opacity, Axe checks, `bn` and `en`. Workflow commit `75f4dc7f67c3873b4a3cffdf371ccfe55c83a054` adds a **non-exempt** focused desktop + mobile Axe step before existing full browser sweeps.
- **Minimal fix:** `03143d0dfce2f6d7392364aa67ac11375bc74bbb` changes only `components/presentation/EditorialMotion.tsx` so the product-detail section's two reveal keyframes have opacity **1**, retaining translation and every other section's existing fade. No gallery markup/colors, customer flows, W00-05/06/07, migrations, backup safeguards or strict audits changed.
- **Acceptance state:** `SOURCE_VERIFIED` at tested SHA `9065be401747954db8f8a57aafcc2fa26d9c5f9f`. GitHub Actions run 44858737895: both required jobs SUCCESS; targeted gallery Axe, full desktop/mobile E2E and existing pre-browser gates passed. Need exact final SHA targeted desktop and mobile Axe passes, full desktop/mobile sweeps, `quality` and `disposable-postgres` job conclusions. No axe exemptions or weakened thresholds are permitted. If tests fail, obtain actual computed-style evidence from `GALLERY_A11Y_DIAGNOSTIC` and investigate only this issue. Owner permission does not include unrelated fixes.

### Exact-head accessibility acceptance — 2026-11-21

- **Independently fetched Actions run:** [44858737895](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44858737895) on head `9065be401747954db8f8a57aafcc2fa26d9c5f9f`, push-triggered, completed overall **SUCCESS**.
- **Jobs:** `disposable-postgres` **SUCCESS**, `quality` **SUCCESS**. The latter's existing production/full dependency audit, R6/R7 regression, staging TLS, TypeScript, ESLint, synthetic build and startup checks succeeded before browsers; no audit exception was introduced.
- **New focused test:** `Measure product-gallery contrast in desktop and mobile (no axe exemptions)` **SUCCESS**. Observed four scenario combinations: `/bn/products/patali`, `/en/products/patali` × desktop/mobile. Every captured gallery Axe violation array was empty; for the three previously failing text elements, browser computed colors were `rgb(132,80,35)` for caption/span and `rgb(88,102,91)` for small; rendered gallery background `rgb(255,252,245)`; computed `product-detail` ancestor opacity **1**.
- **Full isolated E2E:** desktop **89 passed, 3 intentionally skipped, 0 failed**; mobile **89 passed, 3 intentionally skipped, 0 failed**. The formerly failing Bengali gallery WCAG test passed without waivers.
- **Source impact:** one change to the existing product-detail reveal animation, preserving position movement and all other page fades; one new diagnostic/regression test; one additive CI step, plus documentation. No visual palette change, commerce rewrite, TLS modification, migration or main-branch merge.
- **Caution:** a later documentation-only commit will have a newer Git SHA and may trigger another CI run. This verified acceptance belongs to the exact **tested source SHA** above, not automatically to any untested later commit. It does not close W00-05/06/07, W01 picomatch, real recovery, staging, business gates, or production NO-GO.

## 2026-11-21 — W00-05 source-only runtime identity guard

**Authorization and verified baseline:** the owner authorized W00-05 following W00-04 and W00-A11Y-01 verification. Preflight GitHub branch `feat/step-3-2d15-unified-execution-baseline-20261120` head `b9c5a0993764627e49941f456a76160f4c59aded`. This milestone modifies only the existing runtime identity probe and its focused test suite, plus canonical evidence docs. No migration or SQL role bootstrap change.

**Observed risk at baseline:** `assertLeastPrivilegeRuntimeIdentity` only rejected direct SUPERUSER/CREATEDB/CREATEROLE/REPLICATION and direct current-user ownership of the database/public schema. It failed to reject direct `BYPASSRLS`, privilege-bearing membership in other roles, indirect ownership of public schema/tables/sequences/views, and effective `CREATE` rights on public.

**Minimal source guard:**
- Runtime SQL now reads `rolbypassrls`; checks `pg_has_role(current_user, inherited.oid, 'MEMBER')` over roles with elevated attributes (covers role membership even where `SET ROLE` might be possible); checks `pg_has_role` against database/public schema and public object owners; refuses effective `CREATE` on the public schema.
- Guard fails closed unless **every required result is explicit `false`**, including missing rows/fields/nulls. The user-facing security error text is unchanged.
- Focused `tests/staging-compatibility.test.ts` scenarios include every prohibited flag, explicit safe row, incomplete catalog data, SQL text contract, and the previous TLS regression tests. No changes to `W00-06` initialization promise cache or `W00-07` analytics.
- Commits for guard and focused tests: `cdf4e56bd3bef5d3f55f30acdcbce28a84cec396`, `c82454b9a676c61c20ead508ae64d602512e06e4`, `7f94b8482382d85f97078c2246f86bf508ab67b9`, `8af0a4774ccc78eab0898badeab1884a8466d1cb`.

**Acceptance remaining (fail closed):**
1. Execute focused tests + full exact-head GitHub CI with no audit changes; record `quality` and `disposable-postgres` conclusions.
2. In an isolated, locally disposable PostgreSQL 17 populated with exact migrations 001–016, execute the **actual source probe** using a real limited login/capability role; assert allowed business operations and rejected schema/ledger DDL, unauthorized RLS paths, direct BYPASSRLS, role-mediated privilege and ownership. Do not silently copy or run the divergent operator template or adjust migrations to satisfy a test.
3. Review any role privilege exceptions and inheritance of PUBLIC grants and predefined pg roles; don't silently broaden production grants.
4. Do not claim hosted privilege compatibility: Supabase Free roles/pooler/RLS live checks remain separately owner-gated. The previous synthetic single-table role test does not constitute full-schema production validation.

**Status:** `SOURCE_PATCH_COMMITTED / CI AND FULL-SCHEMA PROOF PENDING`. The original W00-A11Y-01 accepted source SHA `9065be401747954db8f8a57aafcc2fa26d9c5f9f` retains full green run 44858737895. W00 overall PARTIAL, W01 advisory unresolved, production NO-GO.


## 2026-11-21 — W00-05 native PostgreSQL verification

**Status** `PARTIAL`. The exact implementation tested for the runtime guard and disposable evidence is `2452f16ae8067c064342f72ba31f157a24b7c93f`. W00-05 has no accepted full-runtime implementation SHA.

- The remote branch began at the documented `700474092ba1a92ced21bca5eb6888ea2da7a692`, 28 commits ahead and zero behind the unified baseline `f39816132a2d1ba13d14294a953ae31afe1c9311`. Migrations 001–016 have no diff from the unified baseline or between the two W00-05 SHAs. The [starting Actions run](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44861172433) passed `disposable-postgres` and failed `quality` at owner preview. Both dependency audit steps passed. Seven subsequent dedicated browser steps were skipped.
- With the new verifier and the original source probe, the real `pg_read_all_data` member was accepted. With the corrected probe, native PostgreSQL 17 rejects that login, a switch-only predefined membership, indirect BYPASSRLS membership, a switched session identity, database/schema/object ownership, and database or public schema CREATE. The schema cases cover direct, inherited, switch-only and PUBLIC grants. Missing rows, omitted fields and non-boolean values fail closed. The guard conservatively treats membership in PostgreSQL's reserved `pg_` roles as privileged, even if a membership edge disables inheritance. The probe covers runtime identity, role membership, ownership and CREATE. Object ACLs and RLS behavior are checked separately in the native verifier. [Corrected implementation](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/2452f16ae8067c064342f72ba31f157a24b7c93f)
- `node scripts/verify-staging-roles-postgres.mjs` uses a network-disabled PostgreSQL 17 container and the application's migration runner. The journal validated all 16 exact source checksums. All 23 business tables had RLS enabled and the migrated schema supplied zero public policies and no table DML for the fixture runtime, anon or authenticated roles. The test uses a real runtime login and narrowly scoped, fixture-only grants and policies for the application's guest checkout and replay. It confirms stock reservation, hidden-row UPDATE filtering, failed INSERT and settings UPDATE under RLS, denied anon/authenticated reads, DDL and escalation refusal, and ledger SELECT/INSERT/UPDATE/DELETE denial. The verifier revokes the default PUBLIC temporary-table privilege in its disposable database. Fixture policy predicates cover synthetic checkout records only. [Native verifier](../scripts/verify-staging-roles-postgres.mjs)
- **Full runtime blocker 1.** The exact `migrationStatus()` call under the limited login fails with SQLSTATE `42501`. `serviceReady()` returns false because it reads `public.schema_migrations` to validate the ledger. The runtime role is required to have no ledger access. [Readiness](../lib/readiness.ts) · [Migration journal read](../lib/migration-plan.ts)
- **Full runtime blocker 2.** `row_security_active()` is true for both courier tables under the limited login. `assertCourierVisibility()` throws `CourierVisibilityError` whenever either value is true, regardless of whether an applicable policy would admit the required rows. This blocks courier-dependent order operations with a guard-approved runtime identity. [Courier visibility gate](../lib/courier-safety.ts) · [Existing R7C dispatch regression](../scripts/verify-r5-review-postgres.ts)
- Read the alternate staging role bootstrap at `9898598e6a5d95493ecc68d3d7e230c7a350f9c8` without applying it. It checks for the presence of migration 016 alone, grants DML on every public table before revoking the direct ledger grant, grants broad sequence privileges, and adds permissive all-command policies across the RLS tables. Its attribute check omits REPLICATION and does not establish effective privileges, transitive membership or ownership of the actual login. The policies leave `row_security_active()` true, and the ledger revoke leaves readiness blocked. [Historical template](https://github.com/rifadukrifat-0035/gram-bazaar-web/blob/9898598e6a5d95493ecc68d3d7e230c7a350f9c8/scripts/staging-runtime-role.sql)

The native verifier exits successfully when its guard, checkout, denial and blocker assertions pass. Its `BLOCKED full role acceptance` output records the two incompatible requirements. Full runtime DML remains unverified pending review of the readiness and courier contracts and a table-by-table privilege and policy design.

### Local evidence for `2452f16ae8067c064342f72ba31f157a24b7c93f`

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Focused staging compatibility tests | 11 | 0 | 0 |
| Full Unit/API suite | 340 | 0 | 0 |
| TypeScript, ESLint and isolated build | 3 | 0 | 0 |
| Existing disposable PostgreSQL verifiers (R3, R5, R5 review, R6, R6 identity, backup, recovery) | 7 | 0 | 0 |
| Disposable staging role verifier (including assertions that reproduce both blockers) and TLS verifier | 2 | 0 | 0 |
| Production advisory audit and strict full advisory review | 2 | 0 | 0 |
| Offline picomatch inventory tests | 3 | 0 | 0 |
| Private owner preview (system Chromium) | 1 | 0 | 0 |
| Privileged MFA browser (system Chromium) | 1 | 0 | 0 |
| Full desktop browser (system Chromium) | 89 | 0 | 3 |
| Full mobile browser (system Chromium) | 89 | 0 | 3 |

The three browser skips per project are the R4 viewport widths assigned to the other project.

The audit reported zero production vulnerabilities and the previously reviewed moderate dev chain in the full audit. The separate W01 picomatch advisory remains unresolved.

### Exact implementation GitHub Actions

Run [44862712225](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44862712225) ran at `2452f16ae8067c064342f72ba31f157a24b7c93f`. `quality` succeeded with 36 job steps passed, zero failed and zero skipped. `disposable-postgres` succeeded with 13 job steps passed, zero failed and zero skipped. Both dependency audit gates, the native staging role verifier, owner preview and the full desktop and mobile browser steps succeeded. These results apply to the implementation SHA recorded above.

## 2026-11-21 — W00-05 runtime compatibility

**Status** PARTIAL pending exact-head Actions evidence. On the verified starting
SHA `0713656c202c1f45e4ecd3ec9434fc88f3036ed9`, a network-isolated PostgreSQL
17 container applied immutable migrations 001–016. The limited login could
complete guest checkout and reserve stock, but its ledger read returned
`42501` and the active courier RLS guard rejected the same login.

- Readiness reads a security-barrier view owned by the operator. It checks the
  view's dependency on the live ledger and compares its row count and SHA-256
  digest with the ordered source filenames and checksums. Missing or mismatched
  evidence fails readiness. The migration operator still validates the ledger
  directly. [Readiness implementation](../lib/migration-plan.ts)
- The private runtime login keeps RLS active. Each authorized transaction
  scopes booking access to one order, including every booking state and the
  predicates required for row locking. The command read policy covers the exact
  replay key across orders, so a key used by another action cannot fall through
  to a provider call. Writes must match both order and key where applicable.
  The guard checks applicable policies while the transaction holds relation
  locks and rejects missing, extra or altered policies before using results.
  [Courier guard](../lib/courier-safety.ts) · [Provisioning SQL](../scripts/runtime-compatibility.sql)
- The native verifier installs the two runtime contracts after migrations
  001–016. It uses a private dedicated login and narrowly scoped fixture
  policies for the other business tables. Provisioning is an explicit
  operator action using `psql -X -v ON_ERROR_STOP=1 -v runtime_role=ROLE -f scripts/runtime-compatibility.sql`.
  Any live execution requires separate owner approval and the applicable
  recovery and environment gates. [Native verifier](../scripts/verify-staging-roles-postgres.mjs)


## 2026-11-21 — W00-06 warm-worker failed-initialization recovery

**Status: SOURCE PATCH COMMITTED; TESTS AND CI NOT YET VERIFIED.** The owner requested continuing the existing baseline with minimal source-only fixes and no random features. At verified head `9609730f7c82c1bccd9ba7fda89adad61adfc9cf`, W00-05's existing ledger/RLS implementation and synthetic verifier were independently inspected; no duplicate edits were introduced. The available GitHub commit-status endpoint returned no entries for that SHA; the PR-run lookup is not a reliable source for push workflows. W00-05 remains **PARTIAL**, not accepted. This does not authorize executing its operator SQL on any live project.

For W00-06 only: `lib/db.ts` now awaits the cached initialization attempt and, if it rejects, deletes `globalThis.gramDB` **only while it still refers to the same failed promise**. This retains shared in-flight initialization, preserves production startup validation, keeps failed connection errors visible, and cannot delete a newer attempt. `tests/staging-compatibility.test.ts` now checks two concurrent callers observing a synthetic rejection, subsequent successful retry, and stale failure not erasing a newer cached value. Source commit `2389d53e1be2c4e449d33d89a767183e1ddc040a`; focused test commit `d4f6ecfff031b00f84994eb6d995875be44e955c`.

**Acceptance remaining:** Run `node --import tsx --test tests/staging-compatibility.test.ts`, full `npm test`, typecheck, lint, isolated build, both strict dependency audit gates, native PostgreSQL verifier and full desktop/mobile browser regression. Fetch the exact implementation SHA's push-triggered GitHub Actions run and verify `quality` and `disposable-postgres` independently. No local tests or CI success were observed in this chat. If the focused test fails, fix only its verified root cause; no security bypass or production data. All existing R6/R7 workflows and migrations 001–016 remain unchanged in this patch.


## 2026-11-21 — W00-07 write-time analytics minimization (source-only)

**Status: SOURCE PATCH COMMITTED / TESTS AND CI UNVERIFIED.** Starting checked GitHub HEAD `d62c04c1fb8b416a32c4ca60b1d3f15fdfa27055`, the anonymous event ingestion route stored a caller-provided `path.split("?")[0]` and `source` (100 arbitrary characters), and the consent-based browser sent actual `pathname` and `document.referrer` hostname. The write-time privacy gap is therefore confirmed in source; no existing database rows were inspected.

A bounded `lib/analytics-dimensions.ts` projection now categorizes paths as `/`, `/products`, `/products/detail`, `/cart`, `/checkout`, `/account`, `/orders`, `/tracking`, or `/other`, and referrers as `direct`, `internal`, `search`, `social`, or `referral`. The consent boundary and existing event session/kind counters are preserved. `components/Storefront.tsx` coarsens the values **before browser transmission**, and `lib/api/handlers.ts` repeats normalization at the **untrusted server insertion boundary**. Dynamic order/tracking/product IDs, query fragments, and arbitrary hostnames are not saved. Double-normalization is intentionally idempotent. Unknown/malformed paths and referrers are folded to fixed buckets, not a new free-text analytics column.

**Source commits:** `f7704dda75458c6f6adec92ff2728b2e58858708` (helper), `7dbc73cc0da5fa497af729f0f31cf4e6e4e4a681` (server enforcement), `2530506cf38dad5714734b44d00b01b0e8382099` (negative tests), `9a7c249e0155dd66c726e77f4f124ae46f3def77` (browser), `a820fb392446ed22bb5113e86c7153d2a159404c` (idempotent categories), `cf54370d77b1b6a870cd63d62934835269daaeb8` (round-trip tests). Data aggregation code and proposed 90-day **preview-only** retention were not changed.

**Acceptance:** run `node --import tsx --test tests/analytics-dimensions.test.ts`, all Unit/API tests, TS typecheck, ESLint, isolated build, full quality and disposable-postgres GitHub jobs, representative consent/pageview/browser E2E, and verify source-on-disk exactly matches tested SHA. The connected GitHub status lookup showed no entries, **not proof of a missing/passed/failed push workflow**. Independently review labels before production analytics acceptance, and make a **separate** owner decision on historical free-form rows; no live data cleanup was authorized or performed. W00-05/06 acceptance remains separately pending. W01 advisory and production NO-GO unchanged.


## 2026-11-21 — W01 picomatch advisory withdrawal verification

The official [GitHub Security Advisory GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) now explicitly states **Withdrawn**, dated **2026-11-18**, with the explanation that the report is not a security issue. This replaces the earlier historical interpretation that an unpatched High remained actively unresolved. The old version range and blank fixed-version field remain on the withdrawn reference page; these do not make the advisory active again. The code's dependency inventory still exposes the dev-only picomatch nodes. Its fixed factual `resolution` label was updated to `WITHDRAWN` and the focused inventory test was updated; **no dependency version, lockfile, vulnerability allowlist, npm audit or CI policy was altered**. The strict audit must still fail closed on actual High/Critical findings and malformed/error reports. This is not a broad security acceptance or a release approval.

**Acceptance remaining:** exact-source `node --test tests/picomatch-inventory.test.mjs`, full strict and production audits, full `quality` and `disposable-postgres` CI on the branch source SHA and evidence reconciliation. The connected GitHub commit-status lookup does not expose push workflow results; do not infer CI PASS/FAIL from empty statuses. W00-05/06/07 source changes remain unaccepted until exact-head regression evidence, and production remains NO-GO.

## 2026-11-21 — bounded exact-head acceptance

The fetched feature tip and exact tested SHA were [`ae8036ec895bff64281549e64deec066c0e6abf2`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/ae8036ec895bff64281549e64deec066c0e6abf2)
(tree `cc3167fad760ec553e52749e2fd1693a88a5ab94`). The source candidates for W00-05, W00-06 and
W00-07 are ancestors. Only documentation changed between the last executable
commit `3b2e5d98619c21aa302503ef61381e193f68d29a` and the tested tip.
Migrations 001–016 match the D.14 parent byte for byte.

| Scope | State at tested SHA | Evidence |
| --- | --- | --- |
| W00-05 | `SOURCE_VERIFIED` | Local network-disabled PostgreSQL 17.11 and GitHub PostgreSQL 17.12 applied all 16 migrations and verified RLS on 23 business tables. The limited login completed guest checkout, reservation and order review while direct ledger DML and DDL were denied. Readiness rejected missing evidence, a forged constant digest and ledger drift. Active courier RLS enforced order-scoped booking writes and replay-key scope. The verifier rejected cross-order key reuse and missing or changed policies, and exercised cancellation, reservation release and unknown provider outcomes. [Native verifier](../scripts/verify-staging-roles-postgres.mjs) |
| W00-06 | `SOURCE_VERIFIED` | Focused staging regression covered concurrent rejection, successful retry and the stale waiter preserving a newer attempt. [Staging tests](../tests/staging-compatibility.test.ts) |
| W00-07 | `SOURCE_VERIFIED` | Focused analytics tests confirmed finite, idempotent dimensions. A disposable API/database check verified three projected writes and rejection of an unsupported event. The browser suite exercised consent withdrawal in Bengali and English. [Analytics tests](../tests/analytics-dimensions.test.ts) · [Consent regression](../tests/e2e/r6-analytics-consent.spec.ts) |
| W01 | `SOURCE_VERIFIED` | Production npm audit returned zero vulnerabilities. The strict full review passed with only the existing moderate development-only `GHSA-g3hv-75wg-m249` chain. The locked dev-only picomatch inventory passed and GitHub confirmed `GHSA-fc5q-39xc-vjpf` was withdrawn on 2026-11-18. [Strict review](../scripts/review-r7h-dependency-audit.mjs) · [Withdrawn advisory](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) · [Known moderate advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249) |

Local checks passed with Node 24.22.1 and npm 11.9.0. Locked install,
focused staging and analytics (16 passed), offline picomatch inventory
(3 passed), unit/API (345 passed), TypeScript, ESLint, the synthetic production
build and startup refusal, the offline tracked-file scan and version floors,
both dependency audits, the loopback TLS checks, the native role verifier and
the native MFA identity verifier all succeeded. The first install/build
attempts encountered the runner's read-only home cache/configuration paths.
Using writable npm and XDG paths resolved those failures.

Local Playwright with system Chromium 155 passed desktop and mobile (89 passed, 3 skipped and 0 failed per project) and privileged MFA (1 passed). Two opted-in pageview checks observed only coarse dimensions in the outgoing request and a successful API response on desktop English and mobile Bengali.

Local owner preview passed on retry (1 passed) after the initial attempt timed out at 180 seconds.

The optional native R5/R7 commerce verifier had one local cart-fence assertion
failure at `scripts/verify-r5-review-postgres.ts:322`. Seven retries at the
same SHA and the exact-head GitHub job passed. The assertion failure did
not recur during this pass.

**GitHub Actions** [push run 44930099426, attempt 1](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44930099426) completed
successfully at the tested SHA. [quality](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44930099426/job/136924634959) passed
36 job steps and [disposable-postgres](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44930099426/job/136924635295)
passed 13, with zero failed or skipped job steps in either job. The quality
logs show both dependency audit results, owner preview (1 passed), privileged
MFA (1 passed), gallery contrast (4 passed), and full desktop and mobile
(89 passed, 3 skipped and 0 failed per project). The browser skips are
the viewport widths assigned to the other project.

**Remaining gates** W00 remains PARTIAL overall. W02 still needs a complete
runtime grant and policy matrix beyond the fixture. Hosted TLS, role/pooler
compatibility, protected staging, recoverability and legacy reconciliation,
merchant data and fulfilment, and manual accessibility on physical devices
remain owner-gated. Analytics taxonomy and any historical analytics cleanup
also need owner review. Production remains NO-GO.

**Next action recorded at W00 acceptance** W02 source-only design and verification of a table-by-table runtime grant and RLS matrix on disposable PostgreSQL 17.

## 2026-11-22 — W02 courier replay contract blocker

**W02 stopped at a verified source contract conflict.** The fetched tip and
tested baseline were [`2c82f0f64e0716173c87bf1649224852a0872d95`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/2c82f0f64e0716173c87bf1649224852a0872d95).
The [W02 work order](W02_RUNTIME_ROLE_FULL_PHASE.md#implement-one-compatible-grantpolicy-package)
requires the exact W00-05 courier scope and forbids an order A transaction
from exposing order B or another user's identity. The existing command
read policy matches the replay key independently of the scoped order.
The runtime can read all columns on that matched receipt. The actual
replay query returns the full row and checks its order, actor and request
hash in the application before fetching the booking. [Provisioning policy](../scripts/runtime-compatibility.sql#L25-L54) · [Replay boundary](../lib/courier-dispatch.ts#L208-L231) · [Exact policy guard](../lib/courier-safety.ts#L48-L120)

A temporary diagnostic extended the existing native role fixture with two
synthetic orders and two distinct staff actors. The network-disabled
PostgreSQL 17.11 instance applied exact migrations 001–016 and the unmodified
W00-05 operator SQL. It confirmed all 23 business tables had RLS enabled
and the default table ACLs were closed before fixture grants.

| Disposable test | Observed result |
| --- | --- |
| Order A scope with order B's occupied replay key | The runtime saw no order B booking row under plain SELECT or FOR SHARE. The replay query still returned B's command receipt, including B's order ID, booking ID, actor ID and request hash. The application rejected the collision with its generic conflict and the provider call count stayed at one. The receipt disappeared from subsequent unscoped reads. |
| Add an order predicate to the command SELECT policy | The exact courier policy guard refused the altered predicate, readiness returned false and valid same-order replay raised `CourierVisibilityError`. |
| Keep the original policy and restrict receipt columns | Valid same-order replay failed with PostgreSQL `42501` because the existing query requires the full receipt. |

The disposable diagnostic verified all three results. The existing native
role and courier assertions passed after restoring the fixture policies and
ACLs. The W02 23-table provisioning implementation and its acceptance
suite stopped at this blocker. This diagnostic is limited to the private
runtime database session and synthetic fixtures.

**Baseline regression evidence** Local baseline checks passed locked install, focused staging and courier tests (41 passed), all unit/API tests (345 passed), picomatch inventory (3 passed), TypeScript, ESLint, isolated build and startup refusal, committed-file scan, security floors, both dependency audits, synthetic TLS and native PostgreSQL role and commerce verifiers. Production npm audit returned zero vulnerabilities. The strict audit reported only the known moderate development chain. Desktop and mobile each had 89 passed, 3 assigned-viewport skips and 0 failures. Privileged MFA and owner preview each passed one test. The previously observed cart-ordering failure did not recur.

Exact-head [GitHub Actions push run 44933349800](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44933349800) completed successfully. [quality](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44933349800/job/136934642666) passed all 36 job steps and [disposable-postgres](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44933349800/job/136934642725) passed all 13, with zero failed or skipped job steps. CI desktop and mobile each had 89 passed and 3 expected skips.

The baseline results apply to the fetched SHA. The executable tree matches
the previous accepted W00/W01 tree, and migrations 001–016 match the D.14
parent. There is no accepted W02 implementation SHA.

**Remaining gates** W02 needs a reviewed source contract that keeps global
idempotency and fail-closed provider behavior while withholding the other
order's receipt fields. Hosted TLS and runtime role/pooler verification,
recovery and legacy reconciliation, protected staging, merchant readiness,
manual accessibility and production release remain separately owner-gated.
Production remains NO-GO.

**Action recorded at the W02 blocker** Authorize replacing the W00-05 cross-order receipt read with a database lookup that returns only a collision result across orders while preserving same-order replay and the no-provider-call guarantee.

## W02 runtime grant and RLS matrix

The named-column ACLs and the command-specific predicates are the source
of truth. The inventory covers all 23 migrated business tables. Application
scope originates in the admitted route, a validated request parameter, a
verified identity, or a row returned by an authorized query. PostgreSQL
receives it as a bound transaction-local JSON value. Scoped operations
pin the protected relations and verify the operator's catalog fingerprint
before reading or writing application rows.

| Table | Runtime actions and row scope | Write and lock boundary |
| --- | --- | --- |
| `users` | Login email, presented session or challenge, the current account, and limited staff privacy review | Customer registration and address update. Account locks use UPDATE eligibility and reject other writes. A password-only projection serves login and credential rechecks. |
| `sessions` | Presented token, own session operations, and expired-session counts for owner retention preview | Insert and revoke within account or token scope. Rotation may lock its presenting session. |
| `categories` | Catalogue or authorized category maintenance | Owner/admin upsert of the reviewed name fields. |
| `products` | Sellable catalogue, product IDs in checkout or a scoped order, and authorized inventory/catalogue staff | Row locks for stock safety. Stock and catalogue updates are limited to the relevant product scope. |
| `settings` | Shipping and content keys only | Shipping may be share-locked by checkout and order work. Configuration writes bind the exact key to an owner/admin request. |
| `orders` | Exact tracking token and order, own account, fingerprint-matched checkout replay, scoped staff order, or authorized reporting | Checkout insert and scoped staff order updates. Other-order key collisions yield only occupancy. |
| `inventory` | Authorized movement history or the actor's exact adjustment replay | Append reservations, releases, and approved adjustments. |
| `audit` | Authorized overview | Append only, with the identified actor or guest checkout. |
| `events` | Authorized analytics and aged retention counts | Append finite analytics dimensions and checkout completions. |
| `rate_limits` | One bound hashed limiter key or expired counts | Atomic key-local upsert and counter increment. |
| `media` | One requested image ID or owner/admin management | Authorized image insert. |
| `carts` | Own account or authenticated checkout | Row locks, revision upsert, and the checkout revision fence. |
| `preferences` | Own account preferences and export | Own language upsert. |
| `customer_notes` | Exact authorized contact lookup | Authorized write at the same normalized phone number. |
| `reviews` | Approved public reviews, own submission, or owner/admin moderation | Own review upsert only into pending state. Owner/admin moderation. |
| `shipment_events` | Scoped staff order or order visible to the authenticated customer or tracking token | Append under the scoped staff actor and order. |
| `notification_outbox` | Order/product event context, staff function, individual notification, or authorized worker | Append and deduplicate, acknowledge, claim, recover and retry with the existing leases. |
| `staff_mfa` | Presented authenticated session, password-verified login, or the scoped enrollment/verification/rotation account | MFA lifecycle fields and row locks. Limited-login retirement remains unverified by the existing safety check. |
| `mfa_challenges` | Presented challenge token or scoped account revocation | Bounded attempts and account/token-scoped creation or deletion. |
| `mfa_recovery_codes` | Scoped MFA verification or rotation | Atomic use, issue and replacement of codes. |
| `privacy_requests` | Own requests or authorized staff review of pending requests | Own request creation. The current API exposes review as a read. |
| `courier_bookings` | Exact staff order scope or a separate limited tracking/report projection | Existing lifecycle and lease mutations under the exact order policy. |
| `courier_booking_commands` | Same-order receipt at the exact replay key. A separate single-column reader projects collision occupancy only. | Append at the exact order and key. Polls claim the globally unique receipt before an external call. |

The operator enters the role names explicitly and installs the package
after migrations 001–016. The full install rejects unexpected roles,
memberships, table ACLs, policies, persistent DDL capability or explicit
temporary-table privileges on the runtime login. The operator owns policy evidence and the
migration ledger. The private login can read the restricted digest view.
The collision, tracking and password projection owners are independent NOLOGIN
roles. PUBLIC, anon, and authenticated receive no application-table grants.
The artifact remains gated off from startup and live use.
[Operator entry point](../scripts/runtime-compatibility.sql) · [Column grants and policies](../scripts/runtime-business-access.sql)

## 2026-11-22 — W02 source acceptance

**W02 `SOURCE_VERIFIED`.** Integrated implementation
[`0b652d016e384ba565a3e25bfc13cc33e92be082`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/0b652d016e384ba565a3e25bfc13cc33e92be082) on the existing feature branch. The
starting head was `f02fdce958dcb49ccffd83499882305a89b3f61e`. The first correction
[`18daf506bd91d9733f19dc2244af87fb60261403`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/18daf506bd91d9733f19dc2244af87fb60261403) passed
[separate push run 44936615277](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44936615277).
Migrations 001–016 and the strict audit policies are byte-identical to the
starting checkout.

- **Courier privacy and concurrency.** Disposable PostgreSQL 17 reproduced
  the older cross-order command receipt exposure before implementation.
  The corrected raw receipt policy requires the same order and key. A
  separate key-only NOLOGIN owner exposes one Boolean through a private
  security-barrier view. The runtime guard verifies its owner, ACL, recorded
  query, table dependency and RLS. Native checks cover same-order replay,
  missing and occupied keys, denial of foreign receipt and role access,
  commit/rollback reset, policy and view drift, cancellation, and unknown
  outcomes. A two-connection collision while a synthetic status poll was
  in flight produced one committed command and one provider call. The
  losing order received a generic conflict before polling.
  [Native courier verifier](../scripts/verify-staging-roles-postgres.mjs)
- **Full runtime.** The matrix above and the SQL provision all 23 business
  tables with named grants, command predicates and transaction-local scope.
  Dedicated collision, tracking and credential projections prevent direct
  foreign receipt access and keep password hashes out of general order
  work. The full limited-login verifier uses the actual API, two-account
  order isolation, PostgreSQL row locks, checkout races and cart revision,
  review and courier transitions, analytics, reports, media, inventory,
  notifications and privacy workflows. It verifies MFA enrollment and
  one-time recovery, expected refusal of a complete retirement snapshot
  under active RLS, denied ledger and DDL access, closed public ACLs,
  timeout rollback, pool reuse and refusal after policy or membership drift.
  [Application verifier](../scripts/verify-runtime-business.ts) ·
  [Operator SQL](../scripts/runtime-compatibility.sql)
- **Verification.** Local locked install, 345 unit/API tests, security scan and dependency floors, TypeScript, ESLint, isolated build/startup, synthetic TLS and both new native verifiers passed. The existing native MFA identity and R5/R7 commerce verifiers passed. The earlier cart-ordering assertion failure did not recur. Production npm audit found zero vulnerabilities and the strict review passed with only the existing moderate development-only chain.
  The exact-head [push run 44969641927](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44969641927) completed successfully.
  The [quality job](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44969641927/job/137046442875) passed all 36 steps and the [disposable-postgres job](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44969641927/job/137046442715) passed all 14. CI reported 345 unit/API tests passed, one privileged MFA case passed, one owner preview passed, four gallery contrast cases passed, and 89 passed with three expected viewport skips on each browser project. Both jobs had zero failed or skipped steps.

For disposable provisioning, use the explicit full-package entry point
`psql -X -v ON_ERROR_STOP=1 -v operator_role=OPERATOR -v runtime_role=RUNTIME -v install_business_access=true -f scripts/runtime-compatibility.sql`.
The starting runtime login has no outbound role memberships, persistent
CREATE rights, or named TEMP grants. PostgreSQL's default PUBLIC TEMP is
supported. PostgreSQL application transactions resolve catalog and public
relations before temporary names. The operator provides the 001–016 schema
and ledger. Dashboard-style inbound membership is accepted when it grants
the operator ADMIN with INHERIT and SET disabled. The operator's temporary
SET and INHERIT grants for transferring and securing the projection views
are revoked during the same installation transaction.

The package is source-verified on PostgreSQL 17 with disposable synthetic
data. Protected staging still needs owner approval and host-specific review
of the private login, role provisioning, effective grants, CA, pooler mode
and workload limits. Recovery and legacy reconciliation, merchant facts,
manual accessibility on physical devices, and production release remain
separate owner gates. Production remains NO-GO.

**Single next action** Review and approve W03 recovery scope, recovery objectives and copy/key custody before any backup or live operation.

## 2026-11-22 — W03–W05 integrated source checkpoint

| Control | Source change / evidence | Disposition |
| --- | --- | --- |
| Branch ancestry | `8c0ad27` directly follows W02 `0b652d0` | Verified through GitHub comparison |
| W03 inventory | `docs/W03_W05_SOURCE_CONTRACT.json` covers public, Auth, Storage metadata and bytes, Realtime, Vault, roles/grants, extensions, provider and app configuration; all real restore flags remain false | Contract source added; real completeness unverified |
| W03 cryptographic restore | Existing `lib/backup-policy.ts`, `scripts/verify-backup-postgres.ts` and `scripts/verify-recovery-postgres.ts` retained; operator live export remains disabled | Synthetic prior functionality; full project provider scope not restored |
| W04 immutability | `scripts/verify-w03-w05-source.mjs` rejects drift from D9 migration source SHA-256 and verifies 001–016 and 23-table target; existing isolated restore-to-upgrade harness remains | Source check added; actual legacy metadata unknown |
| W05 protected source | Offline preflight rejects unsafe .env staging placeholders, pool >1, insecure sslmode and operator DB variables in runtime; existing real pg TLS/RLS tests remain | Source check added; no protected deployment |
| CI | Added branch trigger and two offline controls to both-job workflow. [Exact source run 44972611480](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44972611480) | **IN PROGRESS / NOT VERIFIED at documentation write** |
| Immutable migrations | 001–016 retained; no new live/production migration | Preserved |
| External gates | RPO/RTO/cadence/retention/copy/key custody unset; no live backup, Drive/Bitwarden, credentials, cloud, deployment, production merge or spending | OPEN |

**Status:** W03–W05 SOURCE_IN_PROGRESS, not source-verified or production accepted. Follow [operator handoff](W03_W05_OPERATOR_PACKAGE.md) for negative tests and owner-only steps. A successful workflow on this branch by itself cannot close the unknown provider-specific completeness and hosted gates.



## 2026-11-22 — W03 synthetic adapter boundary

| Batch/workstream | Current disposition | Evidence and limit |
| --- | --- | --- |
| B1 W03–W05 source contracts | SOURCE_VERIFIED (source-only) | Ten-domain scope, immutable migration manifest and staging-template gates passed on exact-head run 44996217241; both required jobs passed at `bb6ff4cd7f0c654d4b9e38cb70c3006088b17413`. |
| B2 W03 service reconstruction | SOURCE_IN_PROGRESS | Commits `52567637f58f986e57f4f5e2d1ce5841c272616d` and `2b50b032ce885fa2f9370189e79f137995e5539a` add `scripts/managed-recovery-adapters.mjs`, six tests, and required workflow execution. It requires declared synthetic/no-network/no-credential context and NODE_ENV=test, requires all ten services, hides receipts, checks digest-shaped evidence references and reverses synthetic rollback, including partial writes. Six focused tests passed. It does not sandbox injected functions, so operational adapters must never be passed. This is an injected adapter contract only; it is not a concrete Supabase SDK/API adapter, independently read-back archive, or provider restore. |
| B3 W04 migration preservation | SOURCE_VERIFIED (synthetic source only); live transition BLOCKED_EXTERNAL | Exact-head run 44996217241 passed all 18 reported PostgreSQL 17 recovery assertions (0 failed, 0 skipped), including migration 007 interruption/rollback/restart and legacy-row preservation. Current live catalog and ledger remain unknown. |
| W05 hosting | OWNER_PENDING / BLOCKED_EXTERNAL | Protected synthetic hosting and owner-approved provider settings were not provisioned or accessed. |
| Owner operations | OWNER_PENDING | RPO/RTO, cadence, retention, key custody, off-site copies and actual service read-back remain undecided or unauthorized. |

Exact-head [Actions run 44996217241](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44996217241) passed on source SHA `bb6ff4cd7f0c654d4b9e38cb70c3006088b17413`: quality 36/36 steps and disposable PostgreSQL 16/16, no failed/skipped steps; 345 unit/API tests passed, and each browser project had 89 passed/3 expected skips. B2 remains SOURCE_IN_PROGRESS; actual provider reconstruction/read-back remains open. Keep production NO-GO.

## 2026-11-22 — Master Execution 1 recovery and migration QA

Starting remote HEAD `566848d98a962d7abac6213f5465dc161d6a70ef` passed
[push run 45007709766](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45007709766).
Quality passed 36 steps and disposable-postgres passed 16, with zero failed
or skipped job steps. The merge base with remote main was
`b3f8a811152072fd23128a23940c7b33c83ac367`.

The existing synthetic runner now redacts raw adapter exceptions while keeping
failed service, phase and cleanup status, and requires a primitive SHA-256
digest. The existing evidence verifier requires explicit stale-session
rejection. The provider procedure records isolated acceptance and stop
conditions for each of the ten existing services.
[Provider acceptance](W03_MANAGED_RECOVERY_SOURCE_ACCEPTANCE.md)

Local focused source verification passed 18 tests. Disposable PostgreSQL 17
passed all 18 existing recovery assertions, including the 15→23 transition,
migration 007 rollback/restart and encrypted archive refusal. The D9 manifest
and migrations 001–016 are byte-identical to the starting HEAD. New source
acceptance depends on the exact push run for this checkpoint. Real provider
recovery and current live legacy state remain BLOCKED_EXTERNAL. Recovery
objectives, custody and operational authorizations remain OWNER_PENDING.
Production remains NO-GO.

Recovery source commit [229468b](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/229468b3a8fd7f6ff214b4ba2c22499cc781b5c7)
passed all 16 steps of [disposable-postgres](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45010946023/job/137172924833),
including 18 focused Node tests and 18 PostgreSQL recovery assertions with
zero failures or skips. Local checks passed 349 Unit/API tests and 113
focused migration, backup, hosting and security tests with zero failures or
skips. TypeScript, ESLint, the isolated production build and startup refusal
passed. The production dependency audit found zero vulnerabilities, and the
strict full review passed with the existing moderate dev-only chain
`GHSA-g3hv-75wg-m249`.

One concurrent local disposable commerce run failed the stale-writer
assertion because the fixture released the account row after observing only
checkout. The unmodified fixture passed on retry. The revised fixture
observes checkout blocked by the holder and the stale writer blocked behind
checkout before release. Original rejection, cart contents and revision
assertions remain required. The revised fixture passed on disposable
PostgreSQL 17. Check both push jobs at the latest branch HEAD before applying
SOURCE_VERIFIED to the new changes.

## W05 source packaging and protected hosting

| Finding | Result and remaining acceptance |
| --- | --- |
| Warm-worker idle PostgreSQL disconnect | Handles the pool's out-of-request error and allows the next query to use a replacement connection. Disposable PostgreSQL terminates the prior idle backend and verifies a new backend serves the same pool. |
| Serverless readiness assets and native upload | Explicit API SQL tracing and a built trace check cover migration sources, `pg` and native `sharp`. Provider adapter and hosted packaging are tracked in the [trial handoff](W05_NETLIFY_FREE_TRIAL.md). |
| Private free hosting | Netlify credit-based Free offers owner-only private visibility. Multiple private reviewers and Functions-only secret scopes are plan blockers. Deployed protection, TLS, RLS, cold start, quotas and rollback remain BLOCKED_EXTERNAL. |

Engineering evidence for `4cdcd4a90390cb4cd76e120021a6618041a3aaae` is recorded in
[continuity](PROJECT_CONTINUITY.md#w05--master-execution-23).
The exact-SHA [quality](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45016607274/job/137190191312) and
[disposable-postgres](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45016607274/job/137190191559) jobs
passed. B4 source is SOURCE_VERIFIED at that revision. W00-10 hosted acceptance
remains BLOCKED_EXTERNAL pending the authorized synthetic provider trial.

## W06/W07 merchant fulfillment and release audit

| Finding | Source correction | Remaining acceptance |
| --- | --- | --- |
| Shipping and dispatch used net product weight despite available gross weight | Checkout, order review and the disabled-by-default courier booking path share measured gross weight for a single pack. The production path refuses missing, ambiguous or less-than-net weight. | Measure each actual pack and approve packaging and transport terms. |
| Stored demonstration rates could be used without a merchant attestation | Non-isolated production requires explicit approval of the saved rate configuration and coverage. The settings update keeps the existing stale-write check and drops approval on omission. | Obtain provider terms and owner approval before attesting rates. |
| A legacy product save could inherit a volume unit after passing the activation check | Activation validates the effective unit under the product lock. The 5 L draft remains non-orderable. | Approve the real oil facts and establish supported volume-package economics before sale. |

The [release packet](W06_W07_RELEASE_PACKET.md) links the exact-commit workflow
and records the incident and support procedure. Merchant approvals, hosted
acceptance, provider recovery and explicit production GO remain open.
