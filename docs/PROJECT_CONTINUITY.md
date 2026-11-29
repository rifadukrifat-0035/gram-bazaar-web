# Gram Bazaar project continuity

This is the canonical handoff for future ChatGPT and Codex sessions. Read it
before resuming Gram Bazaar work and update this same file after each verified
milestone.

## One-line new-chat resume

**Copy/paste:** `Resume Gram Bazaar in rifadukrifat-0035/gram-bazaar-web on feat/step-3-2d15-unified-execution-baseline-20261120. Fetch the latest head and read PROJECT_CONTINUITY.md and STEP_3_2D15_GAP_REGISTER.md. W02 source acceptance passed at 0b652d016e384ba565a3e25bfc13cc33e92be082, Actions 44969641927. Review and approve W03 recovery scope, recovery objectives and copy/key custody before any backup or live operation. Keep hosted verification and production separately owner-gated.`

**Latest W02 handoff (2026-11-22)** W02 is `SOURCE_VERIFIED` at
[`0b652d016e384ba565a3e25bfc13cc33e92be082`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/0b652d016e384ba565a3e25bfc13cc33e92be082). The owner-authorized courier correction
limits cross-order replay to a database Boolean and claims status polls
before contacting the adapter. The operator package covers all 23 business
tables with scoped grants and RLS. The limited-login PostgreSQL 17 fixture
and both exact-head push jobs passed. [CI run](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44969641927) ·
[Grant matrix and acceptance](STEP_3_2D15_GAP_REGISTER.md#2026-11-22--w02-source-acceptance)

**Single next action** Review and approve W03 recovery scope, recovery objectives and copy/key custody before any backup or live operation.

**Prior W00/W01 acceptance (2026-11-21)** W00-05, W00-06 and W00-07 are
`SOURCE_VERIFIED` on tested SHA [`ae8036ec895bff64281549e64deec066c0e6abf2`](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/ae8036ec895bff64281549e64deec066c0e6abf2).
W01 is `SOURCE_VERIFIED` under the existing audit policy. Production npm audit
found zero vulnerabilities. The strict full review found only the known
moderate development-only chain. GitHub confirmed the picomatch advisory
withdrawal. Both required jobs passed in
[exact-head push run 44930099426](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44930099426).
The [gap register](STEP_3_2D15_GAP_REGISTER.md#2026-11-21--bounded-exact-head-acceptance) records local checks, retries and skip counts.

W00 remains PARTIAL overall and production remains NO-GO. Hosted runtime
verification, recovery and legacy reconciliation, staging, merchant facts,
manual accessibility and production release remain owner-gated. Analytics
taxonomy and historical cleanup require owner review.

## Project identity

Gram Bazaar is a bilingual Bengali and English storefront for seasonal commerce,
with catalog and package selection, transactional inventory, order placement and
review, delivery and customer tracking, and secure staff operations. Its private
GitHub repository is `rifadukrifat-0035/gram-bazaar-web`. The stack is Next.js 16,
React 19, TypeScript and Supabase PostgreSQL. Use free services only. The owner
controls staging, production deployment and the launch decision.
[Business requirements](ORIGINAL_REQUIREMENTS.md) · [Architecture](ARCHITECTURE.md)

## Verified engineering history

- **R6** delivered security hardening, privileged MFA, migration and backup/restore
  safety, privacy review, SEO and accessibility work, and release readiness
  checks. Operational acceptance stays owner-gated. [R6 sign-off](R6_FINAL_SIGNOFF_REPORT.md)
- **R7** completed storefront/reporting and order review work, courier booking
  safeguards, tracking, bilingual catalog work, motion/accessibility and the
  final engineering review. [R7 reconciliation](R7_BRANCH_RECONCILIATION.md) · [R7H audit](R7H_FINAL_ENGINEERING_AUDIT.md)
- **Step 3.2B** introduced the manual-only encrypted backup source architecture,
  operator preflight and synthetic archive verification. The real `--backup`
  action refuses execution. [Backup architecture](STEP_3_2B_BACKUP_ARCHITECTURE.md)
- **Step 3.2D.7** defined the source-only IPv4 transport, encrypted artifact
  transport and storage/retention interfaces. [Transport and storage](STEP_3_2D7_BACKUP_TRANSPORT.md)
- **Step 3.2D.8** was the separately authorized live read-only schema audit
  reflected in the 17 November 2026 owner summary. It established the earlier
  historical baseline. [Historical matrix](STEP_3_2D9_RECONCILIATION_MATRIX.json)
- **Step 3.2D.9** created the immutable migration manifest and disposable
  reconciliation and recovery contracts. The independently fetched branch
  `feat/step-3-2d9-legacy-recovery-reconciliation-20261117` was at
  `b51f028abbd5aabf280cc71c551c7295830eb8a6`. GitHub Actions run
  `44124611060` showed success for quality and disposable-postgres.
  [Recovery acceptance](STEP_3_2D9_RECOVERY_ACCEPTANCE.md) · [CI run](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44124611060)
- **Step 3.2D.10** supplied the separate owner-provided 18 November 2026
  catalog-only summary. It records 15 public tables, named missing objects and
  security observations. Row counts, detailed definitions and applied migration
  versions remain unknown. [Versioned evidence](STEP_3_2D10_CATALOG_EVIDENCE.json)
- **Step 3.2D.11** integrates that evidence and adds synthetic transition checks,
  the future migration design and this continuity protocol. Its work branch is
  `feat/step-3-2d11-reconciliation-continuity-20261118`. Implementation commit
  `da9d1fa3a25d604d418171cd8c16fe24d246376b` passed disposable-postgres in
  run `44179902220`. The final Step 3.2D.11 SHA was independently verified as
  `87d9d8845a38d8fd93afb2960410ec71c1577e7d`; its GitHub run
  `44180437087` completed disposable-postgres SUCCESS, quality FAILURE at the
  full dependency review. The unchanged development lockfile includes
  picomatch affected by GHSA-fc5q-39xc-vjpf, and no patched npm release was
  officially listed on 2026-11-18. Preserve the audit gate and do not claim
  that the incomplete quality pipeline passed.
  [Reconciliation](STEP_3_2D11_RECONCILIATION.json) · [Migration design](STEP_3_2D11_MIGRATION_DESIGN.md) · [CI run](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44179902220) · [Advisory](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)

- **Step 3.2D.12**: source-only advisory investigation and pending recovery
  approval checklist, based on `87d9d8845a38d8fd93afb2960410ec71c1577e7d`.
  New feature branch: `feat/step-3-2d12-dependency-security-recovery-20261118`.
  Lockfile shows dev-marked `picomatch@2.3.2` via micromatch and
  `picomatch@4.0.7` via tinyglobby/fdir. High advisory
  `GHSA-fc5q-39xc-vjpf` remains **UNRESOLVED**. No compatible officially
  patched release was verified, no dependency/source fix implemented, and no
  tests or new-branch CI conclusion are claimed. See
  [dependency investigation](STEP_3_2D12_DEPENDENCY_REVIEW.md) and
  [scope approval checklist](STEP_3_2D12_RECOVERY_SCOPE_APPROVAL.md).

- **Step 3.2D.13**: source-only evidence hardening on
  `feat/step-3-2d13-picomatch-evidence-20261118`, derived from D.12 documentation SHA
  `7e2c5a9238e5fa6f8d062b198f804eeda7020d52`.
  Official GitHub advisory [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
  and npm registry checked 2026-11-18: 4.0.7 is still npm latest and no
  officially patched version is listed. Lockfile still contains dev-marked
  picomatch 2.3.2 and 4.0.7. A new offline source-only graph report and
  regression tests expose the lockfile dependency classification and preserve
  an explicit UNRESOLVED status; the quality workflow runs them immediately
  before the original, **unchanged** full advisory audit. There is no dependency
  upgrade, vulnerability suppression or claimed remediation. This record
  must not be interpreted as green CI or production runtime safety. Final
  implementation commit SHA was independently fetched as
  `8748e7e29473711dff7591a133c06501345a7748` on 2026-11-19.
  GitHub combined-status and PR-workflow-run lookups returned no observed
  results for that SHA; do not interpret missing results as CI success or
  failure. The official GitHub advisory checked on 2026-11-19 still lists
  affected versions <=4.0.7 and no patched version. Reconfirm installed
  package tree and all actual CI conclusions before changing readiness status.
  [Graph reporter](../scripts/report-picomatch-dependency.mjs) ·
  [Offline tests](../tests/picomatch-inventory.test.mjs).

- **Step 3.2D.14**: source-only owner recovery-scope decision packet
  prepared on `feat/step-3-2d14-recovery-scope-decisions-20261119`, from the verified baseline
  `1f377f4864a8c7819ad8462d8a5b74e8bb06bcaf`.
  Official Supabase Free-plan documentation reviewed 2026-11-19: no Free-plan
  automatic daily or downloadable dashboard database backups; manual CLI
  export/off-site copy required. Database dumps do not include Storage file
  bytes. A decision matrix now enumerates public data, Auth, Storage, Realtime,
  Vault, roles, provider/app settings, RPO, RTO, retention, cadence,
  encryption/key custody, offsite copies and restore acceptance. **All owner
  decisions remain PENDING**. Proposed numbers are examples only, not
  approved or proven recoverable. No actual backup or production API
  interaction occurred. The picomatch High advisory remains unresolved and
  quality CI is not signed off.
  [Decision packet](STEP_3_2D14_RECOVERY_SCOPE_DECISIONS.md) ·
  [Prior detailed checklist](STEP_3_2D12_RECOVERY_SCOPE_APPROVAL.md).

- **Step 3.2D.14 owner direction (2026-11-20):** owner explicitly requires
  **zero cash cost, very-low-traffic prelaunch, manual-first and scalable
  multipurpose recovery design**. Do not oversize for hypothetical traffic or
  treat earlier candidate 24h RPO / 48h RTO / 7 daily + 4 weekly retention as
  approved. Actual RPO, RTO, cadence, retention and backup provider activation
  remain **UNSET**. Prioritize a separately authorized encrypted, independently
  restorable pre-migration baseline before live schema change; subsequent
  event-driven manual snapshots once the operator and full recovery have
  been reviewed. Never treat Free-plan project pausing as a backup, and never
  claim that a public-only database dump restores Auth or Storage bytes.
  Scope scales on first real orders, customer data, recovery failures,
  quota pressure or Free-plan availability impacts. No live access, backup,
  migration, paid tier or secret access was authorized.
  [Phased owner decision](STEP_3_2D14_RECOVERY_SCOPE_DECISIONS.md).

- **Step 3.2D.15 / W00 (2026-11-20):** The source review and local checks are
  recorded in the [architecture gap register](STEP_3_2D15_GAP_REGISTER.md).
  The dependency audit wrapper now fails closed on incomplete npm reports. The
  production audit returned zero vulnerabilities. The strict full review returned
  only the known moderate chain in this run. GitHub still reports High
  GHSA-fc5q-39xc-vjpf for the locked dev-only picomatch versions, with no patched
  release listed. W01 stays blocked. The register records PostgreSQL CA handoff,
  role validation and warm-worker recovery gaps, plus the analytics minimization
  gap. The existing R6/R7 commerce source, migrations 001–016, backup refusal,
  dependency tree and strict advisory policy were preserved. Production remains
  NO-GO. Owner approvals for risky runtime changes, recovery scope/execution,
  legacy reconciliation, merchant facts and protected staging remain open.
  [Work order](STEP_3_2D15_CODEX_W00_WORK_ORDER.md) · [Execution baseline](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md)

**Historical 2026-11-20 action (completed):** Obtain the owner's decision on authorizing only the
exact D.15 feature branch in the existing verification workflow's push filters
(W00-03). Existing jobs and gates remain in force.

- **W00 checkpoint after CI filter change (2026-11-20):**
  On the D.15 branch, the owner-authorized exact push-filter addition was
  committed as `b5250bebb2135785c23656cdb87edd03d9dfbded`, one YAML
  line and no other files. GitHub combined-status had no entries, while
  the available workflow-run lookup covers PR-triggered runs only;
  push-run results were **NOT VERIFIED**. No quality or disposable-postgres
  success is asserted. The deduplicated
  [gap register](STEP_3_2D15_GAP_REGISTER.md) was corrected to mark W00-03
  `TRIGGER_COMMITTED_CI_UNVERIFIED`. Next W02 candidate is W00-04,
  driver-level SSL configuration handoff; the historical alternate branch
  proposes validating the URL then stripping only the driver-overriding
  `sslmode` from the connection string while retaining explicit verified
  TLS options. This is a **design observation only**, not authorization
  or implementation. W00 remains PARTIAL, W01 High advisory remains open.

- **W00-04 owner-approved source-only TLS driver handoff (2026-11-21):**
  `lib/db-connection.ts` was narrowly changed at commit
  `e8508d232e7901d4f9feecca348e3919988128e2` so production config
  continues to require `sslmode=verify-full` but strips that single
  driver-overriding URL parameter before calling `pg`; explicit approved CA,
  hostname, certificate verification and TLSv1.2 minimum are preserved.
  `tests/staging-compatibility.test.ts` was extended at commit
  `ca2b40018d6c5929ffe182ca76e135735ea94ec4` to inspect actual
  `pg.Client.connectionParameters.ssl`, reject bad sslmode values and
  preserve whitelisted query parameters. See the
  [gap register](STEP_3_2D15_GAP_REGISTER.md) for exact acceptance gaps.
  This is **SOURCE PATCH COMMITTED — TESTS/CI UNVERIFIED**; actual `pg` and
  network TLS handshake were not run in this chat. W00-05 roles, W00-06
  warm-worker retry and W00-07 analytics remain untouched and need separately
  scoped authorization. No real database, secret, backup, migration, hosted
  resource or main merge was accessed/modified. Continue the exact-head
  isolated regression and CI verification before further engineering.

- **W00-04 verified / W00-A11Y-01 scoped accessibility remediation (2026-11-21):**
  The separate Codex run confirmed the source TLS fix against actual pinned pg.
  GitHub Actions run [44845924118](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44845924118)
  shows `disposable-postgres` SUCCESS and `quality` FAILURE solely at the
  full desktop Axe `/bn/products/patali` gallery contrast step, after the
  TLS/security/unit/API/build stages passed. Codex's documentation-only commit
  `565f977c895b8cf50591501c619bfb2a77ad8df5` exists only in its
  local workspace, not the GitHub remote; do not claim it was merged.
  The user explicitly authorized a **separate, narrowly scoped gallery contrast
  fix**. Static CSS contrast meets 4.5:1, but the shared editorial reveal
  animates the entire product-detail ancestor from opacity 0.82 for 480ms;
  alpha-composited caption and small text can then fall to ~4.32:1 and
  ~3.96:1. The targeted diagnostic and desktop/mobile Axe gate are in
  `tests/e2e/gallery-contrast.spec.ts` and the existing workflow.
  The minimal source fix `03143d0dfce2f6d7392364aa67ac11375bc74bbb`
  prevents opacity fading **only** `.product-detail` while preserving movement
  and all other editorial animation. **W00-A11Y-01 SOURCE_VERIFIED** at tested source SHA
  `9065be401747954db8f8a57aafcc2fa26d9c5f9f` in GitHub Actions
  [run 44858737895](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44858737895):
  `quality` SUCCESS, `disposable-postgres` SUCCESS, 4/4 targeted gallery
  locale/device scenarios zero Axe violations, full desktop 89 passed/3
  skipped, full mobile 89 passed/3 skipped. No Axe rule exemptions or
  gallery palette changes. The tested SHA is the acceptance source; subsequent
  documentation-only commits must not be confused with that verified SHA.
  W00 remains PARTIAL, W01 advisory unresolved. The
  [gap register](STEP_3_2D15_GAP_REGISTER.md) is canonical for evidence.
  No live database, secrets, backups, migrations, hosting, merge or paid service.

- **W00-05 approved source-only role isolation hardening (2026-11-21):**
  The owner authorized progressing W00-05 after W00-A11Y-01 source acceptance.
  Baseline was GitHub remote SHA `b9c5a0993764627e49941f456a76160f4c59aded`.
  `lib/db-connection.ts` runtime identity guard now tests direct `BYPASSRLS`,
  inherited/membership paths to privileged roles, public owned objects,
  public schema CREATE and role-mediated database/schema ownership.
  Unknown or incomplete results are rejected, preserving fail-closed startup.
  `tests/staging-compatibility.test.ts` adds negative fixtures and incomplete
  report refusal and retains the previous TLS checks. At this checkpoint the
  source patch was committed and exact-head CI and native full-schema
  effective-role tests were pending. The single-table verifier covered one
  synthetic policy. See [gap register](STEP_3_2D15_GAP_REGISTER.md) for the exact
  evidence and acceptance plan. The source task does not authorize Supabase
  credentials/access, SQL migrations, role grants or deployment. W00-06 and
  W00-07 unchanged. W01 advisory remains unresolved, W00 overall PARTIAL.

- **W00-05 native verification (2026-11-21) — PARTIAL.** Guard and
  disposable verifier implementation `2452f16ae8067c064342f72ba31f157a24b7c93f`
  passed native identity checks and a narrow guest checkout fixture on the
  exact migrations 001–016. The runtime's required ledger denial prevents
  `serviceReady()` from validating history, and `assertCourierVisibility()`
  rejects the required active RLS on the two courier tables. Full W00-05
  acceptance has no SHA. The historical grant template was reviewed in source.
  Both required jobs succeeded at the exact implementation SHA in
  [Actions run 44862712225](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44862712225).
  See the [gap register](STEP_3_2D15_GAP_REGISTER.md#2026-11-21--w00-05-native-postgresql-verification)
  for the native proof and Actions evidence. W01 and production gates remain open.

- **W00-06 source-only warm-worker retry checkpoint (2026-11-21):** After independent
  verification of GitHub HEAD `9609730f7c82c1bccd9ba7fda89adad61adfc9cf`,
  a narrow `lib/db.ts` rejected initialization-promise cleanup was committed
  at `2389d53e1be2c4e449d33d89a767183e1ddc040a`. The focused test at
  `d4f6ecfff031b00f84994eb6d995875be44e955c` covers concurrent
  rejection, successful retry and stale waiter races. Only the existing branch
  was modified; W00-05 candidate and operator SQL, migrations 001–016,
  R6/R7 commerce, strict dependency gate, backup safeguards and main were
  preserved. Exact-head push Actions and local test execution **remain
  unverified**, so neither W00-05 nor W00-06 is SOURCE_VERIFIED. See the
  [canonical gap register](STEP_3_2D15_GAP_REGISTER.md).
  Next action: verify source SHA and `quality` / `disposable-postgres` jobs;
  correct only reproducible failures. W00-07 remains later in the queue.

- **W00-07 source-only privacy hardening (2026-11-21):** Replaced free-form
  stored page paths and referrer hosts in anonymous analytics ingestion with
  finite category projection both in the browser and at the server boundary.
  The existing opt-in consent and traffic counters are unchanged; historical
  stored events were neither read nor edited. Commit range begins at
  `f7704dda75458c6f6adec92ff2728b2e58858708`; final related
  source/test SHA `cf54370d77b1b6a870cd63d62934835269daaeb8`.
  Focused negative and round-trip tests were added but **not executed in
  this chat**; exact-head Actions status remains unverified. The owner must
  review the category taxonomy before production acceptance and approve any
  historical data cleanup separately. W00-05/06 remain unaccepted until
  their own verification; W01 advisory remains open. See the
  [canonical gap register](STEP_3_2D15_GAP_REGISTER.md).

- **W01 withdrawn advisory evidence update (2026-11-21):** The official
  [GitHub advisory GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
  explicitly states **Withdrawn on 2026-11-18**, because the original report
  was judged not to be a security issue. This supersedes historical notes of
  active unpatched High for this GHSA only; do not erase those dated findings.
  The offline reporter `scripts/report-picomatch-dependency.mjs` and its
  regression test were updated to say `WITHDRAWN`. Existing dependency
  tree, lockfile, strict full `npm audit` checks and production audit were
  **not changed or bypassed**. No new exact-head CI acceptance was verified.
  W01 is `ADVISORY_WITHDRAWN_CI_PENDING`, not globally signed off;
  W00-05/06/07 still require source/CI acceptance. Production is NO-GO.

## Security rules

- Obtain explicit owner authorization before altering real Supabase or accessing
  live data. Treat historical evidence as evidence only.
- Verify a complete recoverable backup and isolated restore rehearsal before
  any live migration. Keep backup activation under separate owner approval.
- Minimize secret access and disclosure. The owner controls encryption key
  custody and recovery. Keep sensitive material out of handoffs, logs and Git.
- Keep changes on feature branches and leave merging into `main` to the owner.
  Leave deployment and production configuration under owner control.

## Current blockers and ordered roadmap

Consult [the unified W00–W07 plan](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md) as the source of truth for execution order, dependency gates, owner approvals and evidence. The items below are the historical high-level recovery track, not a separate competing task list.

1. W01 passed source acceptance at the SHA in the latest handoff. The existing
   strict full and production audit gates apply to subsequent source changes.
2. Apply the owner's approved zero-cost manual-first prelaunch direction.
   Numeric RPO/RTO, backup cadence/retention and full service-specific scope
   still need informed decisions before activation; do not automatically choose
   the superseded daily/weekly schedule.
3. Implement and verify the production backup executor and provider adapters
   under a separate authorization. Confirm Google Drive upload/read-back,
   retention and deletion protection with the owner.
4. Confirm owner-controlled encryption key custody and independently exercise
   key recovery. Rehearse a real-data restore into an approved isolated
   destination. Compare catalog, counts and integrity summaries, role access
   and application behavior. Record achieved recovery objectives.
5. With separate authorization, close the live catalog and migration-history
   unknowns, validate legacy-data invariants, rehearse the reviewed transition
   on the restore and obtain explicit live migration approval.
6. Satisfy protected staging gates for access, least-privilege roles, TLS,
   migrations and application workflows. Review the go/no-go matrix and obtain
   the owner's production launch decision. [Staging readiness](PROTECTED_STAGING_READINESS.md) · [Production infrastructure gates](PRODUCTION_INFRASTRUCTURE_GATES.md) · [Go/no-go matrix](RELEASE_GO_NO_GO.md)

## Update protocol

1. Read this document at the start of each milestone.
2. Verify the actual branch, commit and CI run. Match the workflow run to the
   commit and inspect required job conclusions.
3. Update this file in place after a successfully verified milestone. Use the
   verified implementation SHA when a later documentation commit records it.
4. Preserve prior important decisions and link the supporting audits.
5. Record unresolved items and the next concrete owner or engineering action.
6. Claim success only when verified. Report skipped or pending checks explicitly.

## W03–W05 integrated source checkpoint — 2026-11-22

On branch `feat/w03-w05-integrated-source-20261122`, source changes start from D15 documentation checkpoint `8c0ad27b85947e39628d639eaf5fe5ac5b7f1846`, whose parent is accepted W02 `0b652d016e384ba565a3e25bfc13cc33e92be082`. Current implementation checkpoint `0e927a1b7d01ddc722321b89e2960ea85701c39d` adds an explicit ten-service recovery scope contract and fail-closed offline W03/W04/W05 checks, negative tests, and an exact-branch Actions trigger. See [operator handoff](W03_W05_OPERATOR_PACKAGE.md) and [source scope](W03_W05_SOURCE_CONTRACT.json).

**Disposition: SOURCE_IN_PROGRESS; not SOURCE_VERIFIED and not LIVE_VERIFIED.** No new all-green exact-head evidence was available when this record was written. Existing PostgreSQL 17 recovery/migration and backup/restore harnesses remain in the workflow; do not interpret their historical execution as fresh green evidence. The phase is not closed by adding static contracts alone. Run [Actions 44972611480](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44972611480) to obtain actual results. W03 full managed-service restorable reconstruction, W04 actual unknown legacy catalog/ledger reconciliation, and W05 protected hosted checks remain externally gated or incompletely evidenced. Production NO-GO, owner objectives UNSET. No live provider or cloud action was taken.



## 2026-11-22 — integrated W00–W04 source checkpoint

On `feat/w03-w05-integrated-source-20261122`, source commits `52567637f58f986e57f4f5e2d1ce5841c272616d` and `2b50b032ce885fa2f9370189e79f137995e5539a` add a test-only synthetic recovery adapter boundary and six focused tests to the required workflow. The adapter requires all ten listed service domains, stops on an incomplete or failed check, registers rollback before each restore call, rolls completed synthetic operations back in reverse order, accepts only SHA-256 evidence references, and never returns adapter receipts. It refuses to execute unless NODE_ENV=test. This validates its declared synthetic context; the module does not sandbox injected functions, so it must never receive operational adapters. These are source contracts and synthetic tests; they do not implement or prove actual Supabase service restoration.

**Focused local result:** six adapter tests passed, zero failed or skipped. Exact-head [Actions run 44996217241](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44996217241) passed at source SHA `bb6ff4cd7f0c654d4b9e38cb70c3006088b17413`: `quality` 36/36 steps and `disposable-postgres` 16/16 steps, with no failed/skipped steps. CI reported 345 Unit/API tests passed, 0 skipped; desktop and mobile each reported 89 passed and 3 expected skips. Production remains NO-GO. No changes to live data, migrations 001–016, secrets, paid resources, deployment, or main.

| Workstream | Status | Remaining evidence |
| --- | --- | --- |
| B1 / W03–W05 source inventory, migration hashes, staging template | SOURCE_VERIFIED (source-only) | Exact-head [run 44996217241](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44996217241) passed both required jobs at implementation SHA `bb6ff4cd7f0c654d4b9e38cb70c3006088b17413`; no job steps failed or skipped. |
| B2 / W03 managed recovery | SOURCE_IN_PROGRESS | The test-only injected adapter boundary and six refusal/rollback tests passed, but no provider SDK/API restore adapter or independently read-back full-project archive exists. The module does not sandbox injected functions. Actual Supabase service recovery remains unverified. |
| B3 / W04 migration rehearsal | SOURCE_VERIFIED (synthetic source only); live transition BLOCKED_EXTERNAL | PostgreSQL 17 verifier reported 18 passed assertions, 0 failed, 0 skipped on exact-head run 44996217241, including the injected migration 007 interruption, rollback and restart with legacy-row preservation. The current live catalog and ledger remain unknown. |
| W05 protected staging | OWNER_PENDING / BLOCKED_EXTERNAL | No hosted resource, provider access, real TLS handshake, or owner-approved synthetic deployment was used. |
| Recovery operations | OWNER_PENDING | RPO/RTO, cadence, retention, independent copy and key custody remain unset; no export, real key or project data was accessed. |

Migrations 001–016, lockfile, R6/R7 commerce, payment/courier integrations and main were not changed by these adapter commits. Production remains NO-GO. No live backup, restore or migration was authorized or performed.

## 2026-11-22 — Master Execution 1 recovery handoff

Resume on `feat/w03-w05-integrated-source-20261122` after checking the remote
HEAD and both required CI jobs. The Master Execution 1 checkpoint hardens the
existing recovery evidence boundary and independently reruns the PostgreSQL 17
migration preservation checks. [Gap register](STEP_3_2D15_GAP_REGISTER.md#2026-11-22--master-execution-1-recovery-and-migration-qa)

Use the existing ten-domain inventory, synthetic runner, encrypted archive
checks and immutable 001–016 migrations. [Provider acceptance](W03_MANAGED_RECOVERY_SOURCE_ACCEPTANCE.md)

Continue W05 with the Netlify Free provider-specific build and Node runtime,
privacy controls, quotas, health and rollback assessment. Protected synthetic
staging remains owner-gated. Real recovery and live migration require separate
owner authorization and independent evidence. Production remains NO-GO.

Independent QA also tightened the disposable checkout concurrency fixture
after a timing-sensitive local failure. See the same gap-register checkpoint
for the failed run, retry and revised verification.

## W05 / Master Execution 2/3

The implementation starts at `86e4cc8a0cd3c624cfca51870be9b3f8f240c5e6` on
`feat/w03-w05-integrated-source-20261122`, with both jobs green in
[45011352218](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45011352218).
W05 exercises a warm-pool reconnect in disposable PostgreSQL and checks
migration SQL, `pg` and native `sharp` in the production API bundle trace.
The [trial decision and operator steps](W05_NETLIFY_FREE_TRIAL.md) identify
Netlify Free for an owner-only synthetic trial after authorization. Hosted
acceptance is BLOCKED_EXTERNAL. W06/W07 follow the [release handoff](W05_W07_SOURCE_RELEASE_HANDOFF.md).
Production remains NO-GO.

W05 engineering source at `4cdcd4a90390cb4cd76e120021a6618041a3aaae` is SOURCE_VERIFIED. Exact-SHA
[quality](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45016607274/job/137190191312) and
[disposable-postgres](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45016607274/job/137190191559) passed
in [run 45016607274](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45016607274)
with no failed or skipped workflow steps. Local unit/API ran 349 passing
tests. The Netlify adapter generated a Node ZIP and an Edge bundle locally.
Isolated invocation verified Node probes and the proxy CSP nonce. Provider
runtime and private access acceptance remain BLOCKED_EXTERNAL.

## W06/W07 · Master Execution 3/3

Starting remote HEAD was `a01347a1679949cd18bdc07a568da2cf4dece854` on
`feat/w03-w05-integrated-source-20261122`. GitHub reported both required jobs
successful. The W06/W07 packet records the fulfillment changes, merchant and
provider approvals, test evidence location and incident procedure.
[Starting Actions run](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45018138432) · [Release packet](W06_W07_RELEASE_PACKET.md)

Gate A depends on both required jobs succeeding for the exact implementation
SHA and the manual acceptance needed for release. Gate B is OWNER_PENDING.
Gate C is BLOCKED_EXTERNAL. Production remains NO-GO.

## 2026-11-29 — Netlify staging certificate validation

The integrated source branch started at
`c0827a5ea4f749fe565902d86e617eac2f441b05`, with both baseline CI jobs verified
in [run 46217825736](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/46217825736).
The source now parses the configured trust anchor before connecting and
reports the fingerprint match against the actual CA supplied to the pool.
The staging migration digest matches all 16 repository files. Hosted
verification remains blocked at the owner/provider boundary. The next
priority is to confirm the current transaction-pooler endpoint and chain,
then verify the corrected private Netlify staging context. Production remains
NO-GO. [TLS recovery evidence and operator steps](STAGING_TLS_RECOVERY_20261129.md)
