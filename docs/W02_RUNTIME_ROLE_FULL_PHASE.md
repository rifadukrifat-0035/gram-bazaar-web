# W02 — Complete source-only runtime grants and RLS phase

**Baseline:** Source-verified W00-05, W00-06, W00-07 and W01 at `ae8036ec895bff64281549e64deec066c0e6abf2`; GitHub Actions [44930099426](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44930099426) passed `quality` and `disposable-postgres`. Documentation-only checkpoint `98f4e59a7071e1378f62933f77c3382fc9b029b6`. Always fetch the latest branch head and preserve newer commits.

**Mission: finish W02 in ONE integrated source-only execution.** Do not stop after designing a partial matrix; implement the reviewed least-privilege grants/policies, add authoritative reproducible PostgreSQL 17 fixtures, run the entire security/commerce/browser/CI suite, and deliver ONE accepted implementation SHA if all checks pass. If an actual security contradiction is discovered, stop at an explicit failure and give a narrowly defined blocker. Do not open separate tiny W02A/B/C milestones or rewrite existing R6/R7 features.

## Evidence and source boundaries

Read first: `docs/PROJECT_CONTINUITY.md`, `docs/STEP_3_2D15_UNIFIED_EXECUTION_BASELINE.md`, `docs/STEP_3_2D15_GAP_REGISTER.md`, `scripts/verify-staging-roles-postgres.mjs`, `scripts/runtime-compatibility.sql`, `lib/db-connection.ts`, `lib/db.ts`, `lib/migration-plan.ts`, `lib/readiness.ts` and `lib/courier-safety.ts`.

Collect every SQL query and transaction path from `lib/**/*.ts`, `lib/api/**/*.ts`, and `scripts/verify-*-postgres*` **before choosing grants**. PostgreSQL 17 exposes row-lock effects: `SELECT FOR UPDATE` needs UPDATE privilege and compatible SELECT/UPDATE RLS; `FOR SHARE` must remain functional under restrictive policies. Investigate Postgres security-barrier view provenance, policy role membership, `PUBLIC` defaults, `pg_has_role`, role ownership and effective privileges. Do not assume the existence of policies means their restrictions are sufficient.

**All 23 immutable-migration business tables** (verify against the actual migrated catalog, do not silently omit any):

| Table | Runtime operations to trace and constrain |
| --- | --- |
| `users` | Registration, login, password/session consistency, account mutations, staff role guards, reporting |
| `sessions` | Login/logout, MFA session rotation, expiry, session revocation |
| `categories` | Anonymous catalogue reads via server, staff maintenance |
| `products` | Catalogue/owner CRUD, stock reservation/locks, package attributes |
| `settings` | Shipping/content reads and protected owner configuration writes |
| `orders` | Guest checkout and key replay, token tracking, staff review, shipment updates, reports |
| `inventory` | Atomic reservation/release and staff adjustments, audit trail |
| `audit` | Business/security append and authorized review, never arbitrary audit editing |
| `events` | Consent-gated anonymous event ingestion, bounded dimension projection, aggregate reads |
| `rate_limits` | Atomic rate-limit increments and expiration, never broad public access |
| `media` | Authenticated uploads/management, controlled image serving |
| `carts` | User cart RLS and revision locking; cart fence must be deterministic |
| `preferences` | Per-account language settings |
| `customer_notes` | Staff-only private customer notes |
| `reviews` | Valid purchase/customer review, moderation, public approved reads |
| `shipment_events` | Shipment-event append and staff/customer scoped history |
| `notification_outbox` | Transactional event insert, pending queue claim, update, retry/replay |
| `staff_mfa` | Staff enrolment, recovery, rotation and denial to guest/users |
| `mfa_challenges` | Challenge creation/consumption/attempt limits and revocation |
| `mfa_recovery_codes` | Atomic single-use recovery code verification/rotation |
| `privacy_requests` | Request creation, owner review and state transitions |
| `courier_bookings` | Existing W00-05 **order-scoped** RLS, lease/booking/reconciliation and cancellation |
| `courier_booking_commands` | Existing W00-05 **cross-order replay-key** scope; no provider call on collision |

`public.schema_migrations` is **not** a business table: migration operator owns ledger; runtime MUST NOT have ledger SELECT/INSERT/UPDATE/DELETE or DDL. Only W00-05 restricted operator-owned `runtime_migration_evidence` view is approved for runtime read, with digest, count and real dependency proof.

## Implement one compatible grant/policy package

1. Make a **reviewed table-by-table and action-by-action grant/RLS matrix** from actual caller SQL. For every table record exact required column-level privileges when practical; separate minimal READ/INSERT/UPDATE/DELETE, row scope, `SELECT FOR UPDATE/SHARE`, policy dependencies, and denied operations. Include `anon`, `authenticated`, `PUBLIC`, private application login, its capability roles, and operator/migrator separation.
2. Create a **separate, explicit operator-executed source SQL provisioning artifact** (not migration 017, not automatic application startup). It must be idempotent only where safe, deny overprivileged existing roles, preserve exact W00-05 courier scope and restricted migration view, and not silently apply to a real Supabase project. Require explicit operator role argument, protected search_path and transaction. Do not change migrations 001–016 or existing runtime identity protection.
3. Restrict RLS by operation and row identity/context. Avoid unconditional permissive policies, table-owner runtime, `BYPASSRLS`, superuser capabilities, PUBLIC/anon/authenticated application-table grants, blanket `GRANT ALL`, unrestricted SECURITY DEFINER, wildcard grants, broad sequence grants or migration-ledger access. Any unavoidable trustworthy server-authoritative context must be transaction-local, validated, bound to the authorized request and non-forgeable from an untrusted public client. Review SQL injection and transaction scope leak/rollback.
4. Prove positive functionality with the **actual application code** and synthetic fixtures: catalogue, guest registration/login/logout, staff MFA, guest checkout/replay, multi-item inventory concurrency, cart merge/revision, review approve/hold/reject, courier booking/cancel/unknown-outcome cross-order idempotency, owner reporting/analytics retention preview, notifications, private media, customer tracking, customer account and privacy requests. Map every flow to all DB tables/columns it touches. If a module requires an impossible permission contract, report it rather than weakening RLS.
5. In **network-disabled disposable PostgreSQL 17**, apply exact migrations 001–016, assert all 23 table RLS flags and closed default ACLs, provision reviewed role and policies, then run a real limited-login application against them. Positive and negative tests MUST demonstrate:
   - public `anon`, `authenticated`, `PUBLIC` cannot SELECT/UPDATE/DELETE private rows or bypass API authorization;
   - private login cannot CREATE/ALTER/DROP/truncate, change roles, disable RLS, read the ledger, become an owner, or switch into a privileged role;
   - a transaction for order A cannot expose order B, other users' identities or MFA/secret rows, regardless of row-lock mode;
   - missing/changed/restrictive policies and inheritance changes fail closed;
   - timeout, rollback, concurrent checkout, idempotent retries, unknown courier outcomes, cancellation, notification retry and free-plan connection recycle leave consistent state;
   - scoped settings always reset after commit/rollback/pool reuse, no hidden-row false absence causing duplicate dispatch;
   - operator/real Supabase connection and secrets are never used.
6. Add a focused, deterministic regression harness to the **existing** CI `disposable-postgres` job (or extend the current verifier), and run all existing QA gates: `npm ci`, `npm test`, `npm run typecheck`, `npm run lint`, strict full/production audits, isolated build/startup refusal, network-disabled PostgreSQL verifiers, owner preview, privileged MFA and full desktop/mobile E2E. Capture exact passed/failed/skipped counts and any intermittent cart-ordering assertion separately.
7. Obtain **same-source-SHA** GitHub Actions push run, both `quality` and `disposable-postgres` SUCCESS. If only source inspection is available, status remains `SOURCE_PATCH_COMMITTED_CI_UNVERIFIED`. A later documentation SHA is not automatically the accepted code SHA.
8. Update only canonical `PROJECT_CONTINUITY.md`, `STEP_3_2D15_GAP_REGISTER.md`, and the unified plan if needed. Record proof, residual risks, one next action and new-chat resume. Keep repo changes on the existing feature branch without merging.

## Hard boundaries

This task authorizes **source-only SQL and disposable PostgreSQL 17 tests**. It **does not authorize** execution of any SQL against Supabase, reading live data, provisioning roles or staging, obtaining secrets, real backup/export, Auth/Storage/Vault changes, live legacy migration, production deployment, paid services, or merging to `main`. Do not change existing 001–016 migration files, checksums, strict dependency audit, W00-05 courier contracts or MFA safeguards merely to satisfy tests. Source-only phase acceptance is distinct from hosted staging readiness and eventual production GO.

**Finish condition:** One exact tested SHA with complete 23-table, column/action-aware grants/RLS, observable least-privilege runtime success and denial proofs, full CI green and continuity. If not possible without owner-gated live services, complete every independently verifiable source/test component and list only genuinely external blockers; no invented production acceptance.
