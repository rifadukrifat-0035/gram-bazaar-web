# Gram Bazaar — Unified Engineering Baseline & Execution Control Plan

**Status: SOURCE-ONLY PLAN / INITIAL TRIAGE; NOT PRODUCTION-READY.**
**Recorded:** 2026-11-20 (Asia/Dhaka)
**Baseline:** `f39816132a2d1ba13d14294a953ae31afe1c9311` on `feat/step-3-2d14-recovery-scope-decisions-20261119`
**Working branch:** `feat/step-3-2d15-unified-execution-baseline-20261120`
**Canonical handoff:** [PROJECT_CONTINUITY.md](PROJECT_CONTINUITY.md)
**Priority:** zero-cash prelaunch, very low initial traffic; security and correctness are NEVER reduced because traffic is low.

This document is the **single plan-of-record** for dependency ordering, gate ownership and milestone acceptance. The continuity document records exact observed SHAs and milestones. Existing specialist documents remain the sources of detailed technical facts; do not duplicate or contradict them. New findings must link to a specific source, commit, test and conclusion. Planning is not proof.

## Immutable design principles

1. **Security/correctness by design** for one visitor or thousands: fail-closed authentication/MFA, server-authoritative prices/stock, atomic inventory/order transactions, idempotency, least-privilege DB/RLS, input validation, secret isolation, audit trails, TLS verification, and real restore before destructive change.
2. **Zero cash cost now; capacity scales later.** No paid infra, autoscaling commitments, needless microservices, distributed queues, hosted monitoring contracts or synthetic keep-alive traffic. Prefer a simple modular monolith with isolated adapters and measurable scale triggers. Free-plan caps/pause risk are explicit availability limitations, not waived security requirements.
3. **Manual-first operations where safe; not manual security.** Owner-supervised backup frequency can be chosen after data-loss tolerance is set; encrypt/verify and rehearse restoration before any live migration. Manual processes must be documented, repeatable and testable.
4. **One verified baseline at a time:** every feature branch must state parent SHA; inspect concurrent branches and ancestor relation before writing; do not accidentally fork stale code. Avoid independent conflicting migrations or repeated implementation of already completed R6/R7 work.
5. **Fail closed on unknowns:** historic read-only catalog data is not a live migration ledger or current row count; no public-schema-only dump may be called whole-project recoverability; no green release when full dependency audit or production gates are open.
6. **No owner-independent external changes:** source-only branch work is approved. Any live Supabase read, live export, credential access, encryption key generation/custody, Drive/Bitwarden connection, cloud resource setup, paid service, release promotion, main merge or migration needs separate explicit approval and a defined task scope.

## Baseline evidence evaluated (not a full-codebase audit)

| Evidence | Relevant verified observation | Limitation |
| --- | --- | --- |
| `docs/R7H_FINAL_ENGINEERING_AUDIT.md`, `docs/RELEASE_GO_NO_GO.md` | Extensive unit/API, browser and synthetic PostgreSQL engineering coverage in prior R7H; production decision expressly NO-GO | Historical SHA, not acceptance of current head or live providers |
| `lib/db.ts` | Database boundary validates production config, selects a PostgreSQL pool via `runtimeDatabasePoolConfig`, checks least-privilege identity, uses explicit transactions and migration ledger validation | The source delegates pooling to `lib/db-connection.ts`; real pooler and provider connection remain unverified |
| `scripts/review-r7h-dependency-audit.mjs` | Strict full dependency audit rejects High/Critical; must not be weakened | Historical `picomatch` affected nodes; latest patched availability needs recheck |
| `docs/STEP_3_2D11_MIGRATION_DESIGN.md` | 15 legacy tables / 23 target, source-only additive migration plan | Live catalog definitions and actual migration history not complete |
| `docs/STEP_3_2D14_RECOVERY_SCOPE_DECISIONS.md` | Owner approved zero-cash, low-traffic, manual-first **design direction**, not RPO/RTO/retention or execution | Full provider-specific recovery procedures and real backup/restore remain absent |
| `docs/PRODUCTION_INFRASTRUCTURE_GATES.md` | Runtime TLS/least-privilege/pooling, backup and restore, secrets, media, logging, hosting, courier gates open | Provider/live verification and protected staging not completed |
| `docs/BUSINESS_DATA_APPROVAL_MATRIX.md` | Product/price/photo/stock/weight/shipping/COD/legal copy and customer service not approved | Do not claim storefront is ready to accept real orders |

## Canonical ordered workstreams and gates

Every workstream uses states `NOT_STARTED`, `SOURCE_IN_PROGRESS`, `SOURCE_VERIFIED`, `BLOCKED_EXTERNAL`, `OWNER_PENDING`, `LIVE_VERIFIED`, `ACCEPTED`. `SOURCE_VERIFIED` does NOT imply live acceptance.

| ID | Workstream | Dependencies | Starting state and facts | Evidence required to close | Owner approval boundary |
| --- | --- | --- | --- | --- | --- |
| W00 | Baseline control & comprehensive gap register | None | SOURCE_IN_PROGRESS: this plan, cross-doc reconciliation | Latest exact SHA, dated scope, source paths/tests for each finding, no duplicate milestones, independent review | Source-only permitted |
| W01 | Supply-chain / secure CI closure | W00 | BLOCKED_EXTERNAL: picomatch High advisory unresolved in historical audit | Audited dependency tree, supported fix/removal or documented unresolved blocker, exact-head strict full audit, CI job conclusions | No external credentials or audit bypass |
| W02 | Runtime architecture, DB pooling, TLS/RLS, least privilege & scale boundaries | W00 | SOURCE_IN_PROGRESS: prior designs and source boundary; live verification open | Specific source-level config and tests, connection ceilings, concurrent checkout stress, refusal tests; live tests separately gated | Live DB/provider access requires approval |
| W03 | Full recovery design & operator hardening | W00 | OWNER_PENDING: owner accepted zero-cost direction only; public/Auth/Storage/Realtime/Vault scope and RPO/RTO/retention not signed | Threat model, provider-supported per-service scope, encrypt+read-back+key custody and isolated restore acceptance; repeatable runbook | Separate approval for real export/key/Drive/restore |
| W04 | Legacy preservation and migration rehearsal | W03 | BLOCKED_EXTERNAL: 15→23 live transition not authorized | Encrypted recoverable backup proven, current catalog+ledger, safe additive plan, isolated migrated restore, invariant checks | Separate live SELECT, export, then migration permission |
| W05 | Protected staging & hosting readiness | W01,W02,W03,W04 as applicable | OWNER_PENDING: provider and protected staging gates open | Protected synthetic staging, Node/TLS/roles/pooling/rollback/health validation, security+E2E on exact release SHA | Cloud provisioning, secrets, DNS and deployment approval |
| W06 | Business content/fulfilment readiness | W00 | OWNER_PENDING: price, photos, stock, shipping, COD, policies unapproved | Owner-signed truthful product data, measured 5L oil shipping weight, merchant rate/cost, policies and fulfilment drill | Real merchant account, payment/courier activation |
| W07 | Operational launch / go-no-go | W01,W02,W03,W04,W05,W06 | BLOCKED_EXTERNAL: NO-GO | All A/B/C gates, backup/restore proof, owner acceptance, final regression+manual accessibility/device review, incident runbook | Explicit production GO |

**Parallelism rule:** W01, source-only W02 and documentation portions of W03/W06 can proceed in parallel as separate commits only after checking a shared base. W04 live work follows W03 recoverability; protected staging only after its applicable DB/security gates, and W07 follows every required gate. Do not treat `W03` design approval as authorization to run `W04`.

## Focused D.15 source observation

Directly inspected at this branch:
- `lib/db-connection.ts` explicitly distinguishes `serverless-transaction-pooler` and `long-lived`. For serverless it defaults to `DATABASE_POOL_MAX=1` and rejects values other than 1. Production long-lived max is bounded at 10; connect/query/idle timeouts have explicit limits. CA-backed TLS configuration uses `rejectUnauthorized: true`, `servername`, and TLS 1.2 minimum.
- `lib/startup-config.ts` requires an explicit production `DATABASE_RUNTIME_MODE`, validated CA, `sslmode=verify-full`, real HTTPS origins, and rejects migration/backup URLs in the app runtime; it also rejects unsafe development flags and weak-looking secrets.
- These controls disprove the **obsolete source-level assumption** that runtime pooling is still hardcoded to max 5. They **do not** prove actual TLS chain/hostname trust, serverless transaction-pooler compatibility, deployed least-privilege grants, or live connectivity. Those remain owner-gated `UNVERIFIED` until a safe staging environment is approved.

**Initial findings register**
| ID | Classification | Evidence | Recommended next action | Status |
| --- | --- | --- | --- | --- |
| F-D15-01 | Verified implementation strength | `lib/db-connection.ts`: serverless max 1, timeouts, CA options | Retain controls; extend load/connection tests only if a concrete gap found | SOURCE_OBSERVED |
| F-D15-02 | External verification gap (launch-blocking) | `lib/startup-config.ts` / `PRODUCTION_INFRASTRUCTURE_GATES.md` | Confirm exact CA, runtime pooler mode, real least-privilege grants in separately approved isolated staging | OWNER_PENDING |
| F-D15-03 | High supply-chain blocker | `scripts/review-r7h-dependency-audit.mjs` and D.13 records | Supported fixed dependency and exact-head full quality CI; never bypass | BLOCKED_EXTERNAL |
| F-D15-04 | High recoverability blocker | D.11 migration design, D.14 recovery scope | Define scope, implement/verify encrypted backup and full isolated restore before any live schema change | OWNER_PENDING |
| F-D15-05 | Business launch blocker | `docs/BUSINESS_DATA_APPROVAL_MATRIX.md` | Real product claims/photos/prices/weight, COD & returns, courier terms, owner acceptance | OWNER_PENDING |

This register is **initial and not exhaustive**: checkout and authorization paths, middleware, integrations, storage, logging, migration runtime, and complete CI must still be audited.

## Step 3.2D.15 — Architecture gap audit / controlled next action

Current D.15 work is limited to assembling source-based evidence and planning. Next engineering pass should inspect complete current source for:
- `lib/db-connection.ts` actual pool max, transaction vs session pooler use, global reuse, timeouts, TLS CA verification, runtime versus migration identities.
- `lib/config.ts`, `lib/startup-config.ts`, authorization routes, RLS migrations and staff MFA lifecycle: fail-closed security under serverless scaling.
- Cart/checkout/inventory database constraints and idempotency under concurrency (native PostgreSQL fixtures, repeated requests, network retries, real checkout authority).
- Courier/storage/email optional integration isolation; payment remains COD-only unless owner explicitly changes.
- Cache, static asset bandwidth, image optimization, media metadata, rate-limits, bounded requests and operational logs without PII exposure.
- Backup recovery scope, failed jobs, off-site deletion/missing-key threats; full application recovery (not merely `public`).
- `package-lock.json` and advisory state; preserve the non-bypassable high-severity audit.
- Business approval and fake/illustrative product claims versus reality.
Record each finding as `ID | severity | proof(source line/test) | affected invariant | launch impact | minimal fix | free-only cost | dependency | status`. Missing live proof is `UNVERIFIED`, not a confirmed defect.

**D.15 exit condition:** complete source audit and linked gap register; for each verified critical defect provide test/fix or documented blocker; no live operations; continuity updated; actual CI evidence cited. Until then label this milestone `INITIAL TRIAGE`, not complete.

## Owner approvals and checkpoints

- **NOW approved:** source-only design, test fixtures, local/synthetic tests, documentation, free-only/multi-stage architecture, preserve security and no paid spending.
- **NOT authorized:** real Supabase reads/mutations, real backup/restore, Auth/Storage export, access to secrets, Google Drive/Bitwarden, cloud staging, deployment, merge to main, any paid service.
- **Before W03 execution:** owner specifies recovery scope and what data loss (RPO), downtime (RTO), copy retention/cadence are actually acceptable; no assumption of 24h / 48h / daily / 7+4.
- **Before W04:** verify independent recoverable backup, isolate test environment, obtain explicit migration approval separately.
- **Before W05:** approve precise free-tier account and resource creation; no fake paid path.
- **Before W07:** owner signs exact release SHA, product/legal/fulfilment data and incident/recovery readiness.

## Milestone acceptance template

1. **BASE:** branch, parent SHA, conflicts/cross-branch changes reviewed.
2. **SCOPE:** expected files, constraints, prohibited actions.
3. **EVIDENCE:** source paths and reproducible synthetic tests; note missing proof.
4. **RESULT:** commit SHA, exact-head CI job statuses, tests counts (including failed/skipped).
5. **GATES:** owner questions and live dependencies remain explicit.
6. **CONTINUITY:** update `docs/PROJECT_CONTINUITY.md` in place, reference this plan and next approved action.
7. **FINAL:** `SOURCE_VERIFIED`, `BLOCKED_EXTERNAL`, `OWNER_PENDING` or `ACCEPTED` with scope-limited meaning. Never stamp a milestone complete merely because docs were committed.

## Scale trigger policy

When the first real order arrives, customer data is retained, peak requests increase, DB connection pressure grows, Free-plan pausing impacts customers, media volume/storage quota rises, backup objectives are missed, or more staff/providers onboard: assess specific numbers and adjust capacity, cadence and operations without changing core security/integrity architecture. Free-only availability is a business risk, not a rationale to degrade transactional guarantees.

**Not a complete review:** This D.15 initial source pass read only the cited representative files and legacy readiness documents. No CI, synthetic tests or live provider verification were run in this planning commit. Do not claim full audit completion.
