# Gram Bazaar — Codex Work Order: W00 Complete Architecture Evidence Audit

**Stage:** Step 3.2D.15 / W00. This is the NEXT source-only execution contract, not a newly selected feature.
**Repository:** `rifadukrifat-0035/gram-bazaar-web`
**Working branch:** `feat/step-3-2d15-unified-execution-baseline-20261120`
**Baseline before assignment:** requestor observed `9a916e78319f811ada2adbf89f0af0669fae2291`. **Fetch remote branch head; do not assume this remains latest.**
**Canonical plan:** [D.15 unified execution baseline](STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md)
**Canonical continuity:** [PROJECT_CONTINUITY.md](PROJECT_CONTINUITY.md)
**Strict zero-cash, no live connections/migrations, no deployment/merge.**

## Goal

Complete only W00's **full evidence-backed architecture gap register** from the latest verified branch. Preserve all previous good work and all migrations 001–016. The user explicitly forbids arbitrary features, duplicate rebuilds and breakage of earlier functionality. This is audit-first, minimal-correction-only. Advance downstream W01–W07 only when their dependency gates have verified evidence. Do not create independent milestones or a second competing roadmap.

## Required work order — stop at each checkpoint

1. **Preflight:** fetch exact branch head; inspect graph/divergence from documented SHA, file diffs and any concurrent work. Compare against prior R6/R7/D.7–D.15 source and tests. Do not reset, rebase, rewrite, force push, merge, change settings or touch `main`. If a conflicting newer branch/head exists, report the blocker rather than overwriting.
2. Read **all authoritative documents**, including D.15 plan/continuity, R7H audit, R7 master requirement matrix, release go/no-go, protected staging readiness, production gates, business approval matrix, D.11 recovery design, D.12/D.14 owner recovery decisions. Map every prior finding to `complete in source`, `historical success only`, `unverified external gate`, `true source defect` or `obsolete finding`.
3. Inspect relevant source and tests **systematically by boundary**, without selectively cherry-picking: (a) startup/config/proxy/request origins and security headers, (b) roles/auth/MFA/revocation and privacy, (c) product catalog/availability/prices, (d) cart/guest checkout/COD, (e) inventory reservation, order review, cancellation and retry races, (f) courier reconciliation/idempotency, (g) PostgreSQL pool/transaction/migration/RLS/role isolation, (h) logs, rate limits and PII, (i) media upload/storage and fallback, (j) backup operator refuses and full recovery scope, (k) dependency audit and strict CI, (l) customer web/mobile accessibility, and (m) deployment/staging/resource limits. Verify paths/lines, not only high-level descriptions.
4. Record each evidence-based finding in **one canonical gap register** (extend D.15 file or create a linked `docs/STEP_3_2D15_GAP_REGISTER.md` only if a separate register materially improves readability), using columns: ID, boundary, severity, evidence link/path:line/test, expected invariant, observed behavior, affected user scenario, scope, exact minimal remediation, confidence, affected W00–W07 gate, test to prove fix, state, and owner approval requirement.
5. Explicitly distinguish **confirmed vulnerability**, **unverified live/service condition**, **historical limitation**, and **nice-to-have**. Avoid invented criticals, cosmetic rewrites, optional abstractions, new features, new stack, premature optimization and paid services.
6. Confirm at least these already-known facts before repeating old findings: `lib/db-connection.ts` already implements serverless `DATABASE_POOL_MAX=1` and bounded timeouts; `lib/startup-config.ts` has fail-closed production validation; `--backup` is disabled; `public` legacy is 15 tables vs target 23 in historical audits; `picomatch` advisory remains a CI blocker unless an actually verified supported fix is available. Do not change any of them based only on an older memo.
7. **Fixes:** During W00 prefer report + tests. Implement a source fix only for a **reproducible, launch-critical, narrowly scoped defect** where a deterministic regression test demonstrates failure first and the fix does not cross any authorization boundary. For risky or cross-cutting code, first report the exact patch proposal and request user approval in the final response; do not slip it into an audit commit. No migration file/checksum, backup operator, secrets, DB credential, data, or cloud config changes.
8. Run available isolated checks: `npm ci` (if supported), deterministic unit/API tests, relevant native synthetic Postgres tests, TypeScript, ESLint, build with synthetic values, local/offline secret scanner, the **existing** production audit and strict full audit. Do not bypass or downgrade an advisory, modify audit allowlists, mark blocked steps passed, or load customer data. If a failure is environmental or pre-existing, capture exact reproduction and failure status without falsely claiming green. Run browser suites only in their approved isolated E2E configuration and honestly note omitted suites.
9. Independently review diff for accidental changes or weak security semantics. Document tested SHA and CI run ID/job conclusions; if GitHub Actions does not trigger on this branch, do not modify broad CI gates merely to manufacture a green badge—report missing visibility and request owner decision.
10. Update the **same** `docs/PROJECT_CONTINUITY.md` in place: W00 result, exact commit SHA and CI status when known, stable links, next single highest-priority bounded task, unresolved approvals, and a concise one-line new-chat resume. Update the D.15 plan to reflect only verifiable progress. Push source-only commits to this existing feature branch without merge.

## Hard prohibitions

- No live Supabase reads or writes; no querying Auth/Storage/Vault or customer data; no real backup/export or encrypted key handling.
- No real database migration, no migration checksum or runner alterations, no real restore and no staging/cloud production operation.
- No Google Drive/Bitwarden connection, DNS/domain change, third-party activation, user/account credential inspection or CI secret access.
- No paid plan/service, no automatic follow-up work, no background operations.
- No bypassing `GHSA-fc5q-39xc-vjpf`, no `npm audit --force`, no ignoring unresolved high/critical vulnerabilities.
- Never overwrite a concurrent newer branch head, create a duplicate feature set, merge main or deploy.
- Never declare production readiness without complete gates and explicit owner approval.

## Final deliverables

- Exact SHA lineage, branch, commits and files changed.
- Boundary-by-boundary coverage checklist with positive evidence, absent evidence and specifically excluded areas.
- Single deduplicated evidence-backed gap register with severity and dependency order, including at least one provenance link per substantive finding.
- List of verified obsolete findings (e.g. outdated pool-size memo) and why they are obsolete.
- Tests/CI by exact run and pass/fail/skip; classify unresolved picomatch separately.
- Zero-cash design capacity assumptions and observed scale triggers; no speculative paid architecture.
- Confirm unchanged original commerce flows, migrations, backup operator, security gates, main, cloud and sensitive services, citing diff/tests.
- Owner approval requests only when crossing a defined external gate or proposing a risky code change.
- Updated continuity and new-chat resume.
- **Next action:** one smallest already-prioritized task, not a random new milestone.

**Definition of W00 done:** all relevant code boundaries inspected, a non-duplicative gap register backed by source/test evidence, relevant isolated tests run, every finding triaged, CI status honestly reported, continuity updated and no safety boundary crossed. If any of these are missing, mark W00 PARTIAL and specify precise remainder.


## Current priority: acceptance-only W00-05/06/07 and W01 (2026-11-21)

**This section supersedes earlier broad W00 audit directions for the immediate next execution. Do not restart the initial W00 audit or recreate previous source fixes.**

**Last independently fetched branch SHA:** `c6cd5111edf3f005136b8e06116522fdff883e56`. Fetch the latest head before acting and refuse to overwrite newer concurrent changes.

The already-committed candidates are:
- W00-05 runtime readiness attestation + courier RLS protections, source candidate `9609730f7c82c1bccd9ba7fda89adad61adfc9cf`.
- W00-06 failed warm-worker DB initialization retry and regression, through `d4f6ecfff031b00f84994eb6d995875be44e955c`.
- W00-07 browser/server finite analytics dimensions and tests, through `cf54370d77b1b6a870cd63d62934835269daaeb8`.
- W01: official GitHub advisory `GHSA-fc5q-39xc-vjpf` was **WITHDRAWN on 2026-11-18**. Offline inventory status/test have been updated, while strict audits remain in force. **Do not treat this withdrawn advisory as an active unpatched High; do not exempt any other real advisory.**

### One bounded execution sequence

1. Fetch latest remote head, `PROJECT_CONTINUITY.md` and `STEP_3_2D15_GAP_REGISTER.md`. Confirm that the above source is present. Do not create another branch or new roadmap.
2. Use a genuinely isolated, non-production workspace. Run `npm ci`; execute `node --import tsx --test tests/staging-compatibility.test.ts tests/analytics-dimensions.test.ts`, `node --test tests/picomatch-inventory.test.mjs`, `npm test`, `npm run typecheck`, `npm run lint`, the existing audited synthetic build, both existing security audit commands, and the exact migrated PostgreSQL 17 role/RLS/courier verifier `node scripts/verify-staging-roles-postgres.mjs`.
3. Review the W00-05 native tests for denied ledger access, forged/missing evidence, row-policy drift, order-key scoped writes, cross-order idempotency, courier cancellation, and unknown provider outcomes; retain fail-closed behavior. Run approved full desktop/mobile E2E, privileged MFA and owner preview where the existing synthetic harness supports them.
4. Check GitHub Actions **push-triggered** run for the **exact tested implementation SHA**, not only REST combined statuses and not only PR-triggered runs. Inspect both job conclusions, skipped steps and audit output. If GitHub workflows are not available, report `CI_UNVERIFIED` with the exact limitation. Do not claim missing runs or successful runs solely because an empty status list was returned.
5. If a check fails, identify the exact source/test cause and introduce only a minimal targeted patch and regression test on this same feature branch. Repeat affected tests and acceptance on the new SHA. Do not adjust the strict npm audit policy, suppress accessibility findings, relax RLS, broaden grants or change migrations.
6. If checks pass, mark each W00-05, W00-06, W00-07 independently `SOURCE_VERIFIED` with the observed tested SHA, job/run IDs and pass/skip counts. W01 only closes if **all** relevant dependency checks pass with the withdrawn advisory correctly documented and no additional unresolved security findings. W00 aggregate state must not overstate what was tested.
7. Update only the canonical gap register, master plan if needed, and continuity file with the exact SHA and one-line new-chat handoff. Keep full recovery, live Supabase, staging provisioning, catalog approval, deployment and main merge separately owner-gated.

**Stop condition:** after this acceptance pass, report one smallest next task from the existing W00–W07 dependency graph; do not silently begin a production or recovery operation. Any live access, secrets, backup, provider changes, migration, release, paid service, or production merge needs explicit owner authorization.

**Important:** This work order is prepared through GitHub source changes. No Codex execution is implied until the user actually starts the task in Codex.
