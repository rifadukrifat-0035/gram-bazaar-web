# R6H — Internal Second-Pass Security, Commerce and Release Review

> Historical checkpoint below. Its older CSP/keyring implementation statuses
> are superseded by the reconciled owner-verified source and continuation ledger.
> See `R6_PROGRESS.md` and `R6_FINAL_LOCAL_AUDIT_20261107.md` for current scope,
> actual local evidence and remaining release gates. No external audit implied.

**Scope:** Source-level adversarial re-review of the existing R6 modular
monolith, changes through the parent of this document, migration integrity
and isolated CI contracts. **Not an independent third-party audit or a
production penetration test.** All code findings below must be reconciled
with the latest CI before final sign-off. No live service was accessed.

## Security and operational findings

| Severity | Area | Finding | Disposition |
| --- | --- | --- | --- |
| HIGH | Privileged onboarding | Production owner/staff MFA requires a real independently provisioned encryption key, 32+ character enrollment invitation and owner-confirmed migration. Real-factor loss, rotation and break-glass are not yet validated. | **BLOCKED** for release; fail-closed staff login prevents bypass without production keys. |
| HIGH | Database provider | Synthetic PostgreSQL migration and `pg_dump`/`pg_restore` pass in a network-disabled container, but actual Supabase role/RLS, backups, restore capacity and recovery-time objectives are unverified. | **BLOCKED** for release; no persistent DB touched. |
| HIGH | Launch assurance | Private staging/HTTPS reverse-proxy, manual keyboard/screen-reader accessibility, independent security review and commerce sign-off are absent. | **BLOCKED** for release. |
| MEDIUM | MFA key rotation | MFA factor ciphertext and recovery-code HMACs depend on a single external server key; changing it requires a deliberate supported re-encryption/recovery runbook. | **PARTIAL**; no live rotation attempted. |
| MEDIUM | MFA enrollment | First-factor-authenticated un-enrolled staff require a separate global high-entropy enrollment invitation; delivery, rotation and enrollment assignment remain owner controls. | **PARTIAL**; do not ship a common permanent invite. |
| MEDIUM | Web CSP | `next.config.ts` still uses `script-src 'self' 'unsafe-inline'`; removing this without Next.js nonce/hydration verification would break rendering. | **PARTIAL**; document residual XSS risk. |
| MEDIUM | Privacy and erasure | Own JSON export is bounded to 1000 orders, and deletion requests record a non-destructive review only. No legal retention, backup expiry, approved erasure process, or regulator review is provided. | **PARTIAL**; actual deletion intentionally disabled. |
| MEDIUM | Observability/governance | Remote alerting, deployment rollback and enforced `main` branch protection are not configured; no alert provider authorized. | **PARTIAL**; owner must approve ruleset. |
| MEDIUM | Dependency and scanning | No independently verified supply-chain audit, secret scanning, SAST baseline or dependency policy has been completed for this release. | **OPEN**; do not infer from TypeScript/lint. |
| LOW | Preview discovery | `robots.ts` disallows all and route metadata is noindex. Domain, sitemaps, schema and alternate canonical publication need verification. | **INTENTIONAL** preview restriction. |

## Sampled code and test-boundary review

- **Checkout/stock:** `lib/orders.ts`, `lib/domain.ts` and inventory
  migration constraints preserve authoritative server pricing and
  transaction-protected reservations. Earlier R5 test suite checks
  idempotent order keys, concurrent reservations, COD settlements,
  inventory and report access. Re-run the full suite on every major change;
  do not interpret static code inspection as fresh concurrency evidence.
- **Authentication:** `lib/auth.ts`, `lib/mfa.ts` and the auth handlers
  now check *all four* privileged roles server-side. Pre-MFA sessions
  never satisfy `requireRole`; old session cookies are rejected.
  TOTP accepted-step fencing and atomic recovery-code DELETE+session
  insertion protect replay and concurrent use. Test harness keys are
  disposable fixtures, not credentials.
- **Mutation origins:** `lib/config.ts` enforces HTTPS in production
  and `lib/api/request.ts` rejects missing/mismatched Origin and non-JSON
  media types. Next's special localhost URL representation is allowed only
  with a verified marker-owned temporary PGlite harness. Original real
  E2E HTTP 403 was diagnosed and fixed rather than bypassing HTTPS.
- **Privacy/exports:** `lib/api/handlers.ts` customer export explicitly
  selects permitted order fields and excludes procurement costs and
  bearer tokens. R5 CSV formula escaping is retained. Privacy
  correction/delete requests cannot delete data.
- **Data durability:** `lib/db.ts` records SHA-256 migration checksums
  transactionally and uses PostgreSQL advisory locks. The offline
  PostgreSQL verification exercises concurrent migration, checksum
  tampering, failed DDL rollback, MFA/requests RLS and real dump/restore
  with synthetic data. Live/provider checks remain pending.
- **Frontend:** `components/Storefront.tsx`, `StorefrontHeader`,
  `AccessibleDrawer`, `AdminLogin`, account privacy tools and
  `SessionManager` have responsive bilingual or staff UIs.
  Isolated browser coverage includes actual commerce workflows and
  additional MFA/privacy/keyboard checks. No manual screen-reader
  certification has occurred.
- **CI:** `.github/workflows/r6-verification.yml` has read-only tokens,
  `npm ci`, unit/API tests, typecheck, lint, a safe isolated build,
  MFA-specific E2E and full desktop/mobile Playwright, and an offline
  PostgreSQL backup/restore job. Actual job conclusions remain the source
  of truth, not this document.

## Gate classification for this audit snapshot

| Milestone | State | Why it is not full release sign-off |
| --- | --- | --- |
| R6A security | PARTIAL | CSP and true reverse-proxy/deployment security review |
| R6B identity/MFA | PARTIAL | Production enrollment/secret rotation, recovery and independent security review |
| R6C reliability | PARTIAL | Provider RLS, backup/restore/RPO/RTO and real-role compatibility |
| R6D privacy | PARTIAL | Retention/erasure/legal decision and complete consent review |
| R6E SEO/performance | PARTIAL | Domain, public indexing authorization, field CWV measurements |
| R6F accessibility | PARTIAL | Browser keyboard checks added; manual WCAG/screen-reader audit missing |
| R6G operations | PARTIAL | Provider deployment monitoring, rulesets and incident drill |
| R6H release audit | BLOCKED | No independent pen test / complete staging sign-off |

## Owner authorization boundaries

No merge into `main`, deployment, Supabase connection, live credentials,
external payments, messaging, couriers, domain/indexing publication or
provider billing is authorized. Close the high-severity release gates,
obtain an independent reviewer, enable branch rules only with owner approval,
and receive explicit merchant sign-off before release. This is an engineering
checkpoint, **not a release-ready certificate**.

## Addendum — R6D item-level data minimization (2026-11-07)

**Finding (MEDIUM, mitigated in source):** private customer JSON export used
a safe top-level SQL SELECT but returned nested order-item JSON unfiltered.
Legacy or imported records could include internal cost or delivery metadata.
Commit `8c460042` added an explicit item-level field/type allowlist and
synthetic negative test. Source CI run 42273223002 completed successfully:
138 Unit/API passed, dedicated MFA browser passed, focused E2E 16 passed,
full desktop/mobile 112 passed and 6 intentional viewport skips;
disposable PostgreSQL upgrade/restore passed. Independent production data,
backend-role and staging privacy review remains **BLOCKED**.

## 2026-11-07 source re-review checkpoint (internal, not external sign-off)

- **PASS in latest isolated CI** `4457492c`, run 42310238938:
  142 Unit/API, scanner, TS/lint/build, 1 dedicated MFA browser,
  16 focused browser, 112 full browser + 6 expected viewport skips,
  disposable PostgreSQL migrations and offline actual pg_dump/pg_restore.
- **MEDIUM fixed in source:** `scripts/scan-committed-secrets.ts` now
  gates tracked private env files and selected high-confidence PEM/provider
  secrets without printing matches. Positive/negative synthetic tests pass.
  This is defense in depth, **not comprehensive secret detection** or
  a historical Git scan. A future dependency/credential review remains OPEN.
- **HIGH BLOCKED operationally:** existing MFA encryption key also keys
  recovery HMACs; uncoordinated key change can lock out privileged staff.
  Staged rekey/factor replacement, key escrow, safe old-key retirement and
  owner-managed lost-factor recovery remain unimplemented in released branch.
  No experimental keyring branch/commit has been merged into tested source.
- **MEDIUM OPEN:** `script-src 'unsafe-inline'` remains until a
  rigorously tested Next.js 16 per-request nonce deployment is verified.
  `docs/R6A_CSP_NONCE_REVIEW.md` documents acceptance and current
  `max-age=31536000` HSTS without subdomain/preload.
- **HIGH BLOCKED externally:** Supabase actual backup/restore,
  Storage objects and runtime role/RLS, privacy-retention policy,
  independent WCAG/manual screen-reader, CSP/HTTPS staging, full
  external security audit, monitoring and owner-approved deployment.
- This is a second internal source-risk review, **not** independent
  penetration testing, compliance certification or production approval.
