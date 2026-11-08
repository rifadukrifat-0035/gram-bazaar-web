# R7C Antigravity Continuation & Handoff Document

## 1. Identity & Environment Baseline
- **Repository:** `rifadukrifat-0035/gram-bazaar-web`
- **Working Directory:** `/workspaces/gram-bazaar-r7c` (isolated clean worktree)
- **Current Branch:** `feat/r7c-antigravity-20261108`
- **Parent/Base Branch:** `origin/feat/r6-reconciliation-20261107`
- **Starting Verified Commit SHA:** `b057a1d265f2905a197e0c4b5b71536c563f71a0` (`fix(r7b): fence order permissions against staff role downgrade`)
- **Starting CI Status:** Run 42438126510 — BOTH `disposable-postgres` and `quality` SUCCESS.
- **Last Verified Checkpoint SHA:** `b057a1d265f2905a197e0c4b5b71536c563f71a0`
- **Last Remote Push Confirmation:** Branch up-to-date with starting SHA.

## 2. Completed Reconnaissance (Rotation 0)
- **Inspected Files:**
  - `lib/order-review.ts`
  - `lib/orders.ts`
  - `lib/shipments.ts`
  - `lib/couriers.ts`
  - `lib/integrations.ts`
  - `lib/shipping-rules.ts`
  - `lib/domain.ts`
  - `lib/api/handlers.ts`
  - `lib/api/request.ts`
  - `components/admin/ShipmentEditor.tsx`
  - `components/admin/OrderReview.tsx`
  - `migrations/001_initial.sql` through `migrations/013_order_verification.sql`
  - `scripts/verify-r5-review-postgres.ts`, `scripts/verify-r6-postgres.ts`
  - `docs/R7A_REPORT.md`, `docs/R7B_REPORT.md`, `docs/R7B_ORDER_REVIEW.md`, `docs/R7_PROGRESS.md`
- **Discovered Gaps:**
  1. No durable booking state tracking table (`courier_bookings`).
  2. No automated courier dispatch initiation / booking boundary or idempotency management.
  3. No error classification, timeout handling, or ambiguous-outcome handling.
  4. No reconciliation workflow for unknown outcomes.
  5. UI lacks booking state indicators, explicit booking triggers, and unknown-outcome reconciliation alerts.
- **Provider Research Status:**
  - **Steadfast Courier Bangladesh:** Official v1 specification documented:
    - Base URL: `https://portal.packzy.com/api/v1`
    - Booking endpoint: `POST /create_order`
    - Headers: `Api-Key`, `Secret-Key`, `Content-Type: application/json`
    - Idempotency / Deduplication: Keyed by unique `invoice` field (returns 422 if invoice already taken).
    - Status / Reconciliation: `GET /status_by_invoice/{invoice}`, `GET /status_by_cid/{consignment_id}`.
    - Delivery statuses: `in_review`, `pending`, `delivered`, `partial_delivered`, `cancelled`, `hold`, `unknown`.
  - **Pathao:** Secondary provider retained as manual/future option.
  - **Live Integrations Policy:** Fully disabled in production; feature-gated; mock adapter with high-fidelity failure modes for test execution.

## 3. R7C Subtask Breakdown & Roadmap
- [ ] **Subtask 1 (R7C-B & Schema):** Additive migration `014_courier_dispatch.sql` creating `courier_bookings` table + booking lifecycle types and domain models.
- [ ] **Subtask 2 (R7C-D):** Courier provider integration boundary: strict request/response schemas, error classification, redacted logging, timeout handling, feature gate, and mock adapter.
- [ ] **Subtask 3 (R7C-A & R7C-C):** Server/DB dispatch eligibility enforcement, transactional idempotency, duplicate prevention, and booking lifecycle state machine.
- [ ] **Subtask 4 (R7C-E & R7C-C):** Manual courier compatibility and ambiguous-outcome reconciliation workflow.
- [ ] **Subtask 5 (R7C-F & R7C-G):** Admin Dispatch Console UI improvements & safe customer status projections.
- [ ] **Subtask 6 (Regression & CI):** Full test suite, PostgreSQL concurrency, browser tests, secret scanning, build, durable commit, push and CI verification.

## 4. Current Work in Progress
- **Current Subtask:** Subtask 1 — Migration `014_courier_dispatch.sql` and booking lifecycle types.
- **Files Modified / Created:**
  - `docs/R7C_ANTIGRAVITY_HANDOFF.md` (created)
- **Tests Executed:** Baseline `npm test` (206 pass, 0 fail), `npm run typecheck` (pass), `npm run lint` (pass), secret scan (pass).
- **Open Bugs:** None.
- **External Blockers:** None for autonomous engineering; live courier credentials intentionally disabled by design.
- **Exact Next Safe Action:** Implement additive migration `014_courier_dispatch.sql` and unit test `tests/r7c-migration.test.ts`.
- **Actions That Must NOT Be Repeated:** Do not re-run npm ci without need. Do not touch `/workspaces/gram-bazaar-web`. Do not modify existing migrations 001-013.

## 5. Codex recovery checkpoint — 2026-11-08 (Asia/Dhaka)

The earlier sections are preserved historical notes, not verified current status.
Remote WIP is `0309a9c9cf08ee0534b977db3bd174ce63be6dc1` (13 files), directly on
R7B `b057a1d265f2905a197e0c4b5b71536c563f71a0`. Recovery uses isolated worktree
`/workspace/gram-bazaar-r7c-recovery`, branch `feat/r7c-antigravity-20261108`.
Original dirty Codespace is not accessed. The other Codex task's separate23-file
R7C draft remains intact in `/workspace/gram-bazaar-r6-reconciled` with a complete
119163-byte patch at `/workspace/artifacts/gram-bazaar-r7c-20261108/preserved-pre-antigravity-recovery.patch`
(SHA256 `3bb2e3980a82aff3b5ae475c0ae3d7a592fa32c823cacc981b9af0ba7d94d096`).
Its alternate migration014 must NOT be combined with this branch's migration014.
No feature work is being copied wholesale or replayed onto this WIP.

All13 WIP files and R7B source/docs were audited before recovery source edits.
Existing locked dependencies were copied without reinstalling or changing the
lockfile. Local tracking is absent because environment fetchspec tracks only
main; remote configuration was not broadened. Explicit normal branch pushes
will be used. Initial worktree creation with automatic tracking failed harmlessly
before creating any branch/path; an explicit no-tracking worktree succeeded.

Unchanged-source diagnosis: Node24.22.2, existing locked dependencies, owned
disposable PGlite. `node --import tsx --test tests/r7c-courier-dispatch.test.ts tests/r7c-migration.test.ts`:
12 pass/0 fail/0 skip. The historical undefined assertion is NOT reproduced;
no root cause is guessed. Typecheck and lint pass. Production build fails with
browser imports of `pg`/`fs`/`net`/`tls`: `lib/couriers.ts` reexports server
adapter/dispatch modules into the client shipment editor. Complete logs are in
`/tmp/gram-bazaar-r7c-recovery-20261108/`.

Bounded recovery checklist:
- [ ] Remove server exports from client capability module; keep live adapter
  unconditionally disabled until separately verified merchant/API authorization.
  The earlier claimed official contract/invoice deduplication remains unverified.
- [ ] Strict generic request/result validation, bounded timeouts, safe error/log
  categories, fixture adapters, no raw customer/provider error persistence.
- [ ] Durable intent/processing state, one active record, payload-bound receipts,
  role/order locks, conservative unknown/crash/late-result reconciliation.
- [ ] Fence physical dispatch, Hold/Reject and old manual saves against unresolved
  attempts; retain stock/COD and current product/carrier/destination checks.
- [ ] Supervisor-attested absence/cancellation; never treat 404/not-found as proof
  of no booking or hold a network call in a database transaction.
- [ ] Preserve migration014 checksum; add an additive follow-up for missing
  uniqueness/receipts and validate ledger/native backup/restore compatibility.
- [ ] Complete actual admin eligibility/loading/error/stale-state/manual controls,
  private recovery queue and accessible desktop/mobile browser coverage.
- [ ] Repair privacy test to use a real valid synthetic tracking token; adversarial
  provider/DB failure, role revocation and concurrency tests plus native PostgreSQL.
- [ ] Complete quality gates; add this authorized R7C branch to existing read-only
  CI triggers, save incremental normal checkpoints, verify exact-SHA both jobs.

Source findings include missing replay handling (request_hash unused), no active
uniqueness constraint, callbacks overwriting stale shipment snapshots without
order/actor fences, order Hold/Reject/dispatch ignoring booking rows, no current
carrier recheck, poisha passed as BDT, raw errors, and incomplete customer-privacy
assertions. These are review findings requiring reproduced cases before fixes.
Existing mock/state/schema/API/UI pieces are retained and corrected. No R7D,
provider activation, production data or deployment is authorized.

### Recovery checkpoint1 — server/browser boundary and closed transport

Reproduced two additional failures using a fetch stub (no network): constructor
`enabled:true` could execute a provider request, and nested array/name/email/raw
response fields bypassed redaction. Corrected by retaining the existing adapter
interface/mock but making the live Steadfast transport unconditionally disabled,
without reading credentials. Removed server reexports from the client capability
module. Bounded recursive redaction covers arrays and free-form personal/raw
fields. Existing normal metadata/partial phone masking remains compatible.

After correction: 14 focused pass/0 fail/0 skip; actual production build PASS;
ESLint PASS. Baseline TypeScript PASS and build runs TypeScript again. This is
an incomplete recovery checkpoint, NOT full R7C acceptance. Added only the exact
authorized branch to existing read-only quality/PostgreSQL CI triggers; permissions,
security rules, test counts/retries/timeouts unchanged. Complete initial failure
logs retained. Original13-file WIP commit and migration014 remain in history.

Next exact task: reproduce and correct missing durable deduplication, unknown
and late-result/role/order fences, strict fixture contracts and supervisor recovery.
Preserve migration014 checksum with additive migration015. Do not start R7D.
