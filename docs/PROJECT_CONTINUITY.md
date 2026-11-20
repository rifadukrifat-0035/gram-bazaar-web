# Gram Bazaar project continuity

This is the canonical handoff for future ChatGPT and Codex sessions. Read it
before resuming Gram Bazaar work and update this same file after each verified
milestone.

## One-line new-chat resume

**Copy/paste:** `Gram Bazaar resume: open private GitHub repo rifadukrifat-0035/gram-bazaar-web; read docs/PROJECT_CONTINUITY.md and docs/STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md from current verified branch feat/step-3-2d15-unified-execution-baseline-20261120; verify actual latest SHA/CI and prior branch divergence; continue W00 architecture source audit with read-only baseline first, no duplicate/unsolicited features, no live DB/backup/secrets/deploy/merge, ask before owner-gated operations.`

**Latest documented handoff point:** 2026-11-20, W00 **INITIAL TRIAGE / NOT CLOSED**, last confirmed prior implementation SHA `e44d0231ceaaf8a3821de8e2238d932043446fbb`. Check GitHub for any newer commit before acting. The master W00-W07 roadmap and open items are in the D.15 document. Complex full-repo implementation/testing is a Codex candidate; routine source checks and continuity updates can be handled directly; Work is optional for multi-application or browser-dependent processes only after required permissions. Do not assume a job has run unless its actual CI evidence is verified.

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

- **Step 3.2D.15 (initial execution control / ongoing audit):** owner requires
  **one verified baseline, a dependency-ordered work plan, milestone acceptance
  evidence, regular updates and explicit permission before external actions**.
  Work branch `feat/step-3-2d15-unified-execution-baseline-20261120` starts from
  `f39816132a2d1ba13d14294a953ae31afe1c9311`.
  A consolidated [execution baseline](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md)
  tracks W00 baseline control, W01 security CI, W02 runtime and scaling,
  W03 recovery, W04 legacy migration, W05 staging, W06 business readiness,
  W07 launch. Initial source inspection verifies `lib/db-connection.ts`
  already enforces serverless pool max=1 and TLS CA configuration and
  `lib/startup-config.ts` has explicit production fail-closed checks;
  the old pooling=max5 finding must not be reused without fresh evidence.
  Actual provider TLS/roles, complete source architecture, test execution,
  security advisory, recovery rehearsal and owner sign-offs remain open.
  **This is an INITIAL TRIAGE, NOT a completed full audit.** No live account
  interaction, credential use, real backup, staging provision, migration,
  deployment or merge occurred. Exact new branch CI remains unverified.

**Next bounded task (Codex suitable):** Complete W00 full source review under
[Step 3.2D.15 Codex W00 Work Order](STEP_3_2D15_CODEX_W00_WORK_ORDER.md).
Audit all listed boundaries before making changes; preserve code and migrations,
report a single evidence-backed gap register, run isolated regressions, and
keep the existing security audit blocker visible. This task has been **prepared
in GitHub**, not automatically submitted to or completed by Codex. The owner
can invoke Codex using that file and the latest verified branch SHA. Only
small source checks and documentation were handled directly in this chat.
`W00` remains `SOURCE_IN_PROGRESS`; W01–W07 are not silently advanced.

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

1. Keep picomatch advisory blocking until independently verified remediation and complete security tests.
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
