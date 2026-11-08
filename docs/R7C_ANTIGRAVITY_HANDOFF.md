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
