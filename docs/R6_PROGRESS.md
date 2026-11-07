# R6 Development Progress — 2026-11-06

**Repository:** `rifadukrifat-0035/gram-bazaar-web`  
**Recovery base:** `0e54cf1b80f01e65a332961a88a1ca48acff0836`  
**Working branch:** `feat/r6-work-completion`  
**Main:** `b3f8a811152072fd23128a23940c7b33c83ac367` (untouched)

## Verified implementation and gaps

| Milestone | Status | Implemented | Remaining release gates |
| --- | --- | --- | --- |
| R6A security | PARTIAL — E2E recovery verified | Strict runtime origin/database validation; verified loopback-only disposable E2E exception handles Next.js internal localhost URL; production HTTPS and database guards retained; exact JSON media-type check, safer HSTS, negative tests | CSP inline-script review, proxy-origin coverage, hostile-environment and independent browser security audit |
| R6B identity | PARTIAL — implementation in source | Existing async scrypt/atomic signup plus additive MFA schema; encrypted TOTP, five-minute pre-MFA challenges, fail-closed privileged sessions (including legacy cookies and all four staff roles), one-time recovery codes, owner-invite enrollment UI, session list/revocation, focused Node tests and dedicated browser test | Independent adversarial review, secure production key provision, owner invitation rollout, missing-device recovery, factor/key rotation, true deployment smoke and latest CI sign-off |
| R6C data integrity | PARTIAL — real disposable PostgreSQL verified | Transactional SHA-256 migration ledger, PostgreSQL advisory-lock coordination, repeated/concurrent migration checks, checksum-tamper rejection, failed-DDL rollback and real offline pg_dump/pg_restore into second disposable database | Provider-specific/Supabase clone upgrade, verified customer-data backup/recovery, RLS with intended database roles, authorized rollout and recoverability metrics |
| R6D privacy | PARTIAL — non-destructive source work | Existing R5 CSV and role-scoped exports retained; new own-account JSON export, pending correction/deletion-review workflow, owner/admin review queue, bilingual account UI and isolated regression tests | Verified latest CI, legal retention/erasure decision, auditable execution of approved requests, analytics-consent audit and third-party privacy assessment |
| R6E SEO/performance | PARTIAL | Existing preview noindex and robots disallow retained | Verified domain/metadata, sitemap, performance benchmarks; only after publication approval |
| R6F accessibility | NOT VERIFIED | Existing responsive layouts retained | WCAG 2.2 AA manual/automated review and fixes |
| R6G CI/operations | PARTIAL — full isolated E2E green | Least-privilege GitHub Actions: 125 Unit/API tests, typecheck/lint/build, HTTP login, focused/full desktop/mobile Playwright, plus independent offline real PostgreSQL migration/restore job | Revalidate full browser checks on final code, observability, alerting, CI branch enforcement and operations sign-off |
| R6H release audit | BLOCKED | Safe source review and baseline CI evidence collected | Independent full-site security, functional, PostgreSQL, accessibility and backup sign-off |

## Actual CI evidence

- CI run 1, SHA `4991fb2`: **120/120** unit/API tests; typecheck, lint, isolated build passed.
- CI run 2, SHA `620fc35`: 122 unit/API tests passed, then **TypeScript FAILED** (async scrypt inferred as `unknown`); subsequently fixed.
- CI run 3, SHA `3d3a482`: **122/122** tests; typecheck, lint, isolated build passed.
- CI run 4, SHA `eac7490`: **123/123** tests; typecheck, lint, isolated build passed.
- **Run 5 / SHA `6b5071c`: FAILED — 60 failed, 30 passed, 6 skipped out of 96 Playwright cases.** First failing POSTs did not print statuses. Later focused run / SHA `b99bcfc` explicitly recorded HTTP 403 `{"error":"Forbidden"}` for owner login and customer registration; 6 failed, 9 passed (desktop focused).
- **Run 10 / SHA `05fbf73`: HTTP probe confirmed** the browser Origin was `http://127.0.0.1:4173`, while Next.js's internal request URL was `http://localhost:4173`; E2E sentinel and directory ownership verification were both true. HTTP POST returned 403.
- **Run 11 / SHA `c85bdb1`:** loopback-only fix passed real HTTP 200 smoke login and focused desktop suite (15 passed); full combined desktop/mobile suite: 95 passed, 1 failed, 6 skipped. Remaining failure: mobile admin login after shared-state desktop run; not independently proven to be rate limit.
- **Run 12 / SHA `8842db98`: SUCCESS** (https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42244224113). **125/125** Unit/API tests, typecheck, ESLint and safe isolated Next.js build all passed. Isolated admin HTTP login: 200. Focused desktop Playwright: **15 passed**. Full desktop: **48 passed, 3 skipped**. Full mobile: **48 passed, 3 skipped**. **Full E2E totals: 96 passed, 0 failed, 6 skipped** (102 total incl. new regression tests). All original Playwright cases retained; projects isolated into independent disposable PGlite databases. Auth rate limits stay enabled and have a separate regression test.
- The six reported Playwright skips are **intentional project/viewport partitions** in `tests/e2e/r4-audit.spec.ts`: desktop skips three mobile-only viewport cases, mobile skips three desktop-only cases. Each of the six widths has a corresponding execution in its assigned project; the six skipped project/width combinations themselves were not executed.
- **R6C real PostgreSQL:** Source SHA `09733758` passed the disposable database upgrade/repeat/concurrency/checksum/failed DDL and actual pg_dump/pg_restore job (run 42254594771), but its parallel TypeScript check failed on three test-harness result-row annotations. SHA `b0679cc5` fixed typing; the subsequent PostgreSQL job exposed a transient Docker startup race (run 42255070725). SHA `7f20eb6` added the final-process/SQL readiness check, and its **disposable-postgres job PASSED** in https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42255370104.
- The parallel application quality/E2E job on SHA `7f20eb6` has passed Unit/API tests, typecheck, lint, build and HTTP login at documentation time. Its final browser run must be checked separately; the last completed, verified full-browser pass remains SHA `8842db98` (run 42244224113).
- **Run 21 / SHA `cca2f0fc`: SUCCESS** (https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42261720880). 132/132 Unit/API, typecheck, lint, isolated build and HTTP smoke passed. Full E2E **96 passed, 0 failed, 6 intentional project/viewport skips**; focused E2E 15 passed; disposable PostgreSQL job passed. First R6B MFA server/crypto/UI was included.
- **Run 22 / SHA `c703213a`: FAILED overall**: 135/135 Unit/API and disposable PostgreSQL passed, but the new dedicated MFA browser test had one *test selector ambiguity* at the last assertion (two role=alert nodes). It had already exercised enrollment, second factor, recovery and replay failure. Selector fixed in commit `8f10d91c`.
- **Run 23 / SHA `8f10d91c`: IN PROGRESS at this checkpoint** (https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42264033043). Includes dedicated MFA browser validation, R6C MFA-schema/recovery concurrency checks and R6D privacy backend/UI/browser tests; do not call it passed until complete.
- Historical R5 and original R6A reported tests are not current release evidence.

Only temporary, network-disabled PostgreSQL container fixture databases were migrated and restored. No existing business or Supabase database was connected, migrated, backed up, restored, or modified. No production deployment, payment, courier, SMS or email provider was activated.

**Last fully verified complete CI: `cca2f0fc` (run 42261720880). Latest R6B/R6D code awaits run 23. Overall release status: BLOCKED.** `main` must remain unchanged until independent review and explicit merge/deployment authorization.

## 2026-11-07 — Rotation checkpoint: R6D consent and R6E route validation

- Recovered newer source work at branch SHA `b4acf32c`, rather than overwriting changes since the prior `dc4806f7` handoff. Draft PR #12 is still open and unmerged; `main` remains at `b3f8a811`.
- **Run 42266917883 / SHA `b4acf32c`: FAILED overall.** The offline PostgreSQL job, Unit/API, typecheck, lint, isolated build, HTTP login, dedicated privileged-MFA E2E and focused desktop E2E all passed. Full desktop: **54 passed, 1 failed, 3 skipped**; the single failure was a Bengali analytics-consent test locator matching three buttons because it used a non-exact name `না`. Mobile was skipped when desktop failed.
- **Commit `f5cf8564`:** Fixed only the Bengali consent test selector with `exact:true`; preserved the existing privacy behavior and all tests.
- **Commit `9f888d95`:** Fixed a distinct R6E route-validation defect: product/category detail URLs now require exactly one resource ID. Added a browser regression for a valid product URL and four surplus-segment 404 cases.
- **Current verification:** https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42271400061 — source SHA `9f888d95`; offline PostgreSQL has passed, and full browser checks are **pending** as of this checkpoint. Do not claim the new source commit passes complete CI until the run completes.
- Current release blockers: owner-approved MFA enrollment/secure secret provisioning and recovery/rotation drills; provider-specific Supabase backup/restore and RLS; real staging HTTPS/CSP behavior; independent WCAG, privacy, performance and security assessments; domain/business review, branch protection and explicit deployment authorization.
- **Next action:** inspect completed run 42271400061, fix any remaining failures without disabling tests, update this file and `docs/R6_RELEASE_READINESS.md`, and append exact verified evidence to Draft PR #12. Continue R6A–R6H only on the existing branch. Never merge, deploy or connect to persistent business data.

## 2026-11-07 — Verified full R6 CI after Bengali consent and route fixes

- **Source commit:** `9f888d95f57ccf1d80eeef00279632317c00191e`.
- **Successful run:** https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42271400061 — BOTH jobs **SUCCESS**.
- **Unit/API:** 138 passed, 0 failed/skipped. TypeScript, ESLint, isolated Next.js production build and HTTP login smoke test: **PASS**.
- **Dedicated actual MFA browser:** 1 passed. **Focused desktop browser:** 16 passed.
- **Full desktop:** 56 passed, 0 failed, 3 intentional project/viewport skips.
- **Full mobile:** 56 passed, 0 failed, 3 intentional project/viewport skips.
- **Complete full-suite total:** **112 passed, 0 failed, 6 intentional skips**. The 6 skips are established R4 cross-project viewport partitions, not new disabled test cases.
- **Offline PostgreSQL 17:** successful transaction-locked migrations, MFA/privacy schema + RLS, concurrent recovery consumption and fixture `pg_dump`/`pg_restore`; no production or Supabase project accessed.
- **Defect R6D:** Playwright's broad Bengali “না” selector also matched unrelated disabled buttons. `f5cf8564` requires an exact accessible name. This was a locator ambiguity, not evidence of bypassing analytics consent.
- **Defect R6E:** Previously product/category routes accepted trailing path segments. `9f888d95` enforces exactly one identifier and adds a positive valid-product check plus four 404 negative cases.
- No live courier, payment, email, SMS, remote database, merge, branch-protection policy or deployment changed.
- **Next safe milestone:** threat-model and strengthen MFA key/factor rotation and owner-controlled recovery; review Supabase-specific backup/restore checklist, WCAG 2.2 AA and R6A CSP/staging behavior. These remain **BLOCKED/PARTIAL**, not validated by isolated CI.

## R6D nested JSON export hardening — verified 2026-11-07

- Source SHA `8c4600427a5a1bb0237ae8f8e675cc8b903caee0`, workflow https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42273223002: **SUCCESS** in both `quality` and `disposable-postgres`.
- Customer privacy export SQL already selected permitted top-level order columns but returned the stored `items` JSON unchanged. Legacy/imported snapshots may contain additional internal procurement or delivery-rules metadata nested in items. `lib/api/handlers.ts` now explicitly projects only string `id/en/bn` and finite numeric `weight/quantity/price/total` from each item.
- `tests/r6-privacy.test.ts` now inserts a synthetic order item containing `cost`, `internal_memo`, `delivery_rules` and nested `malformed.token`, asserts public values survive, and verifies all internal fields are absent from the user's portable export.
- Verified CI: **138/138 Unit/API**, TypeScript/lint/build/HTTP smoke **PASS**, MFA browser **1 passed**, focused desktop E2E **16 passed**; full desktop **56 passed, 3 skips**, mobile **56 passed, 3 skips**. Combined full suite **112 passed, 0 failed, 6 intentional project/viewport skips**. Offline PostgreSQL 17 migration/restore job **PASS**.
- This prevents a nested JSON internal-field exposure in customer exports. It does not authorize production erasure, legal retention decisions, live database migrations or deployment. **R6D remains PARTIAL; R6H release remains BLOCKED**.

## 2026-11-07 — R6C provider research (no external operation)

- Added `docs/R6C_SUPABASE_RECOVERY_CHECKLIST.md` based on current official
  Supabase backup, CLI restore and RLS guidance.
- Provider docs confirm **no included accessible daily backup entitlement
  on Supabase Free**; an updated November 2026 FAQ says some Free backups
  may be kept temporarily for access after upgrading. This is not an
  owner-controlled no-cost recovery guarantee. A manually tested encrypted
  export, off-site copy and restore rehearsal remain necessary.
- Provider backup excludes uploaded Supabase Storage API object contents,
  and `service_role` bypasses RLS; test the real application role and grants
  separately when an authorized disposable clone exists.
- **No** Supabase connection, role audit, backup, restore, spend or production
  data change was performed. This milestone is provider-specific documentation,
  **not a passing provider recovery gate**.

## 2026-11-07 — R6B step-up recovery-code regeneration: FULL CI PASS

- Source commits: `b99a2b324cc03511e26499b7a619a8b3ef5b2238`
  (API/UI), `56de9b5befd2ba29487eb3778dba829718673ffd`
  (adversarial tests), `e9ec12b47bf494bf54dc6d32eecc9f501eaed343`
  (correct fail-closed concurrency-status test).
- Latest fully tested source: `e9ec12b4`, GitHub Actions
  https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42308293749
  — **SUCCESS** quality and disposable-postgres jobs.
- **140/140** Node Unit/API tests; TypeScript, ESLint, isolated Next.js build,
  HTTP login **PASS**; dedicated MFA browser **1 passed**; focused desktop
  **16 passed**; full desktop **56 passed, 3 expected R4 viewport skips**;
  full mobile **56 passed, 3 expected R4 viewport skips**. Full E2E:
  **112 passed, 0 failed, 6 intentional skips**.
- Implemented `POST /api/auth/mfa/recovery/regenerate` for fully
  MFA-verified staff. Requires current password and an unused TOTP code,
  uses server-side transaction/session locking, atomically invalidates all
  previous recovery codes and all existing staff sessions/challenges,
  issues ten new one-time codes and rotates the current session.
  Added bilingual staff UI; no SMS/email or production enrollment.
- Tests prove guest/customer and hostile-Origin denial, invalid password/OTP,
  replay prevention, one-time issuance, old session/challenge revocation,
  audit redaction and concurrent request denial.
- Previous run 42308018963 failed **one test assertion only**: concurrent
  loser returned HTTP 401 instead of expected 403; both statuses deny
  access. Test fixed in `e9ec12b4`; no bypass, rate-limit weakening or
  deleted tests. The corrected full run is green.
- **Second-pass key rotation finding (HIGH for operational readiness):**
  changing `MFA_ENCRYPTION_KEY` alone would invalidate existing encrypted
  factors AND keyed recovery-code hashes. Do not release a staged keyring
  unless existing staff sessions fail closed when their factor becomes
  undecryptable; an unpublished experimental keyring implementation has
  not been attached to this branch and has **no CI evidence**.
- The production owner/staff identity rollout, lost-device recovery,
  old-factor replacement, secure key escrow/rotation, staging CSP and
  external security review remain **BLOCKED**; R6B overall **PARTIAL**.

## 2026-11-07 — R6A source review and deployment-specific CSP decision

- Reviewed the actual `next.config.ts` security headers against current
  Next.js 16 App Router guidance at
  https://nextjs.org/docs/app/guides/content-security-policy.
- Corrected an outdated R6A design-document HSTS claim: source uses
  `max-age=31536000`, not two years with subdomain/preload.
- Added `docs/R6A_CSP_NONCE_REVIEW.md` describing the request-scoped
  `proxy.ts` nonce migration, multi-route browser acceptance matrix,
  dynamic rendering and hosting/cache implications.
- **No CSP policy changed**: removing `unsafe-inline` before matching
  Next.js hydration/server scripts and true hosting validation could break
  checkout and admin sign-in. Production CSP security gate remains PARTIAL.

## 2026-11-07 — R6G secret scan and final full CI: VERIFIED

- Latest tested application source `4457492cd791f2db19273018e48bc73a9c2800d4`.
  GitHub Actions https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42310238938: **SUCCESS** both `quality` and `disposable-postgres`.
- New `scripts/scan-committed-secrets.ts`: offline scan of `git ls-files --cached` tracked text and private `.env` names; detects high-confidence private key PEM and selected cloud/provider token signatures. Prints ONLY file paths + categories; no actual token values, remote API calls, paid scanner or dependency addition.
- `.github/workflows/r6-verification.yml` runs the scanner as a fail-closed job step after `npm ci`. `tests/r6-secret-scan.test.ts` checks synthetic positive and negative patterns without storing any real key.
- **Secret scan PASS; 142/142 Unit/API PASS, 0 fail/skipped; TypeScript PASS, ESLint PASS, isolated build PASS, HTTP 200 login PASS; dedicated privileged-MFA browser 1 PASS; focused desktop 16 PASS.**
- **Full desktop: 56 passed, 3 established viewport/project skips; mobile: 56 passed, 3 established skips. Full suite: 112 passed, 0 failed, 6 intentional skips.** Offline PostgreSQL 17 migration/MFA/RLS/pg_dump/pg_restore job PASS.
- This is a high-confidence **current tracked files** check, not an exhaustive secret scanner, Git-history scan, dependency vulnerability audit, CI/provider secret classification or externally certified review. No checks were weakened or skipped.
- Earlier R6B recovery-code regeneration remains verified on source SHA `e9ec12b4` (run 42308293749, 140 passed). R6C Supabase Free backup/restore checklist is documentation only; R6A Next.js 16 nonce-CSP review is documentation only; neither operated on production.
- **Release remains BLOCKED** for safe production MFA encryption-key rotation and break-glass/lost device recovery, actual provider-specific Supabase backup/restore/RLS, independent staging CSP/HTTPS, legal erasure/retention, real WCAG/screen-reader/mobile and security review, alerts/rulesets, verified business content/domain and owner approval.
- **Reproducible next step:** use the current HEAD of `feat/r6-work-completion`, keep Draft PR #12 unmerged, inspect `docs/R6B_PRIVILEGED_MFA_PLAN.md` and `docs/R6C_SUPABASE_RECOVERY_CHECKLIST.md`. Implement an isolated independently reviewed active/previous MFA keyring with per-request fail-closed factor decryptability, old recovery-hash key migration and a safe key-retirement preflight. Test on synthetic PGlite and offline PostgreSQL only. Preserve last green code SHA `4457492c`; rerun full CI and document actual outcomes. Never merge or deploy without owner consent.

### Provider backup nuance — 2026-11-07 re-verification

- Rechecked official https://supabase.com/docs/guides/platform/backups
  and the November 4 FAQ
  https://supabase.com/kb/troubleshooting/will-backups-be-accessible-from-the-dashboard-immediately-after-upgrading-to-a-paid-plan-hXY4rs.
  Free does **not include accessible daily backups**; Supabase says it
  currently retains some daily copies for possible access after a paid
  upgrade, which may be discontinued. Corrected earlier overly categorical
  language stating that no Free backups are taken.
- No Free plan or billing change, live Supabase query or restore occurred.
