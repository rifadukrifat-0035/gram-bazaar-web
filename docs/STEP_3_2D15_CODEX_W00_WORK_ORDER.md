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
