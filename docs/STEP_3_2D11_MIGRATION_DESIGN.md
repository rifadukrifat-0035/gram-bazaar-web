# Step 3.2D.11 legacy reconciliation design

This design describes a future owner-approved change. The target is the catalog
produced by PostgreSQL 17 from the immutable migrations 001–016. The
18 November 2026 audit summary is historical evidence. Its detailed catalog
rows and application row counts are unavailable. The 17 November evidence and
its migration-history observations retain their original provenance.
[Audit summary](STEP_3_2D10_CATALOG_EVIDENCE.json) · [Generated reconciliation](STEP_3_2D11_RECONCILIATION.json) · [Target catalog and source hashes](STEP_3_2D9_MIGRATION_MANIFEST.json) · [Earlier matrix](STEP_3_2D9_RECONCILIATION_MATRIX.json)

## What the evidence establishes

All 15 historical table names are in the target. The audit reports zero type or
nullability mismatches among the existing columns it compared. All 15 shared
tables match the fixture on enabled RLS, disabled FORCE RLS and postgres
ownership. Both catalogs report zero public policies and zero user-defined
public SQL functions. Ownership in a future environment depends on who creates
the objects. The aggregate comparison is 15→23 tables, 88→182 columns, 15→23 PKs,
9→19 FKs, 22→52 indexes and 33→75 constraints. The known gaps on existing tables
are 22 columns, eight indexes and eleven checks. Eight absent tables account
for the rest of the target additions. [Generated reconciliation](STEP_3_2D11_RECONCILIATION.json)

The source complement fits the counts and the synthetic 001–003 fixture
reproduces those counts and named gaps. Exact existing column identities and
definitions, defaults, PK/FK definitions, index identities and validity, and
constraint identities and validation still need catalog rows. The earlier
summary supports nine FK source-column/target-table relationships. Their target
columns, actions, deferrability and validation remain unknown. The audit
identifies explicit privilege entries for postgres and service_role. Obtain
per-object ACLs, grantors, grant options, memberships, default privileges and
effective access separately. The earlier empty Supabase migration listing and
absence of a public ledger leave applied migration versions and checksums
unknown. Preserve both observations as historical snapshots.

## Stage 0 — gates before implementation or execution

1. Approve the complete recoverable scope and recovery objectives. Include public
   schema and rows, role mappings, dependencies, configuration and separately
   recoverable managed Auth, Storage, Realtime and Vault scope. Document provider
   procedures and any accepted exclusions. Obtain encrypted backup integrity,
   independent storage read-back and a successful rehearsal in a separate approved
   destination, including owner-controlled key recovery.
2. Under separate authorization, capture the exact public catalog and the actual
   migration history. Compare fully qualified identities, types, defaults,
   collations, keys, index predicates and expressions, validity, constraints,
   dependencies, owners, security and grants. Confirm row counts and app
   invariants with private aggregate checks. Flag unexpected objects and verify the
   definition of every same-named object. Stop on unresolved drift.
3. Rehearse the proposed changes and affected runtime paths in an isolated restored
   copy. Record row counts and field-level integrity summaries before and after.
   Measure lock waits, scans, rewrite risk, WAL and disk usage. Agree to a write
   freeze or a compatible writer rollout for order, cart and inventory transitions.
   Set explicit lock and statement budgets. Decide how the approved reconciliation
   will be recorded after verification, independently of source migration history.

## Stage 1 — add columns to existing tables

Use short transactions per compatible group and qualify the schema. For each
NOT NULL target, use a safe constant default only after approval of the value
for existing rows. Where semantics require a backfill, add the column nullable,
establish the default for new writes, backfill in bounded batches, then validate
and enforce NOT NULL. Include per-batch counts and a resumable selection rule.
Time-based defaults need an explicit meaning for old rows. Keep each existing
table's ownership, RLS, FORCE RLS, policies and ACLs intact. Verify service-role
and least-privilege application access over the new columns. If a transactional
group fails before commit, roll it back. After commit, pause the feature and
repair forward using the before/after reports. Preserve columns carrying new data.

| Target columns and dependency                                                                                  | Compatibility, defaults, preflight and backfill                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **products.gallery** (004)                                                                                     | Required JSONB, empty array. Keep the primary image and media references. Verify product read compatibility and array shape for any partially deployed column.                                                                                                                                                                                                                                                                                                                                         |
| **carts.revision**, **carts.updated_at** (006)                                                                 | Required integer 0 and timestamptz with now() for new writes. Preserve items and user PK/FK. Approve a reconciliation timestamp for older rows without verified update history. Check revision semantics and pause incompatible cart writers until optimistic concurrency works.                                                                                                                                                                                                                       |
| **products.min_quantity**, **max_quantity**, **quantity_step**, **quarantined** (007)                          | Required integers with defaults 1, 50, 1 and 0. Verify compatibility with the units users can order and with stock/reserved arithmetic. Establish whether legacy quarantined stock exists before accepting zero. A discrepancy requires explicit reconciliation before enabling stock mutations.                                                                                                                                                                                                       |
| **inventory.reason**, **quarantine_delta**, **balance_stock**, **balance_quarantined**, **request_hash** (007) | Nullable text/integer balance evidence and request hash, with required integer quarantine_delta default 0. Use zero only if the ledger semantics support it. Preserve movements, product references, order identifiers and original balances. Leave missing history and hashes null. Audit sale, reservation, release, return and quarantine paths against product totals. Verify retry behavior with null historical hashes.                                                                          |
| **products.delivery_rules** (008)                                                                              | Required JSONB with empty object default. Verify prior shipping eligibility and the shape of any existing overrides. Defaults need no per-product business backfill after compatibility approval.                                                                                                                                                                                                                                                                                                      |
| **orders.locale**, **orders.cost_items** (009–010)                                                             | Required text locale defaults to bn for new rows. Confirm whether reliable historical locale evidence exists and approve handling of unknown locale before any customer-visible message. Cost snapshot is private nullable JSONB. Leave unavailable historical costs null and preserve order item snapshots. Verify API redaction.                                                                                                                                                                     |
| **sessions.mfa_verified_at** (011)                                                                             | Nullable timestamptz. Keep existing sessions unverified and enforce fresh privileged MFA server-side. Verify user/session FKs, session revocation, enrollment flow and the response to missing key custody.                                                                                                                                                                                                                                                                                            |
| **orders.review_status**, **review_revision**, **review_history** (013)                                        | Required text pending, integer 0 and JSONB empty array. Enumerate old and unexpected business statuses before the backfill. Keep awaiting, confirmed, packing and ready orders pending until actual review. Mark verified historical dispatches legacy without marking them approved, inventing a reviewer or overwriting reviewed records. Check the status mapping against the broader SQL 013 predicate. Freeze affected writers or use per-order guards, with before/after counts for each status. |
| **products.package_value**, **package_unit**, **shipping_weight_grams** (016)                                  | Nullable positive integer amount and grams, with required text unit default kg. Validate allowed units and existing package behavior. Keep unknown amounts and weights null and require verified physical weight for a feature that depends on it. Volume needs no automatic weight conversion.                                                                                                                                                                                                        |

## Stage 2 — validate checks and add missing indexes

Add checks after their columns and intended defaults exist. Inspect counts of
violating rows and resolve them by an approved business decision before
validation. Prefer scoped `NOT VALID` check creation followed by a separately
scheduled validation if scans warrant it. The check applies to new writes as
soon as added. Avoid division by zero by gating quantity rule validation on
verified positive steps. Confirm `convalidated` and compare exact expressions.
Migration 007's name-only lookup makes a relation-scoped check essential.

| Missing checks                                                                            | Prerequisite and rejection condition                                                                                                   |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| orders_locale_check                                                                       | Locale present. Values outside bn and en reject.                                                                                       |
| orders_review_status_check, orders_review_revision_check                                  | Review state and revision present. States outside pending, approved, hold, rejected and legacy or negative revisions reject.           |
| products_min_quantity_check, products_max_quantity_check, products_quantity_step_check    | Each quantity field present and between 1 and 50.                                                                                      |
| products_quarantined_check                                                                | Quarantine field present. Values outside 0–100000000 reject. Application preflight must also check reserved and sellable availability. |
| products_quantity_rules                                                                   | Validate positive step and both bounds first. Reversed bounds or a range that is indivisible by the step reject.                       |
| products_package_unit, products_package_value_positive, products_shipping_weight_positive | Package columns present. Units outside kg, g, l, ml and piece, or non-null amounts/weights at or below zero, reject.                   |

Check existing same-named indexes by relation, definition, validity, readiness
and dependencies. Build after prerequisite fields and semantic backfills.
Check expression semantics and query plans on the approved sample. All eight are
non-unique. An ordinary build can block writes. Evaluate concurrent creation in
a separate non-transactional step with progress monitoring and a bounded
maintenance plan. If it fails, inspect the resulting index state and address an
invalid index only after confirming its identity and dependencies. Preserve
existing ACLs. If a committed check blocks legitimate writes, stop the affected
workflow and review a forward adjustment with the same validation criteria.

| Missing index               | Prerequisites                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| inventory_product_date      | product_id, created_at DESC, id DESC. Verify null date handling against movement pagination.                                                                                    |
| inventory_return_order      | order_id, product_id, kind. Confirm the return lookup and legacy order identifier assumptions.                                                                                  |
| media_created_id_idx        | COALESCE(created_at, -infinity) DESC, id DESC. Match nullable chronology in seek queries.                                                                                       |
| orders_awaiting_age         | created_at and id with status awaiting. Verify the predicate against operational age reports.                                                                                   |
| orders_chronology_seek      | COALESCE(created_at, -infinity) DESC, id DESC. Test null chronology.                                                                                                            |
| orders_customer_phone_seek  | customer JSONB phone expression, chronology expression and id. Validate phone lookup on representative normalized fixtures and confirm access to customer data remains limited. |
| orders_user_chronology_seek | user_id followed by chronology expression and id. Confirm nullable user handling.                                                                                               |
| orders_review_date          | review_status, created_at DESC, id DESC with awaiting, confirmed, packing or ready predicate. Build after review backfill and confirm queues match the intended statuses.       |

## Stage 3 — create eight empty tables in dependency order

Before each create, confirm absence and that parent PKs, unique keys, ownership
and types match the manifest. The expected target columns, required values,
defaults, PKs, FKs, check definitions and indexes for each table are specified by
the [executed target manifest](STEP_3_2D9_MIGRATION_MANIFEST.json). Start empty
with future writes using those shapes. No historical event, identity,
notification, privacy request or booking is synthesized. A discovered existing
table is drift and requires exact comparison and data validation before
continuing. Create each dependency group with indexes, RLS and reviewed grants
in the same transaction for empty tables. FK validation and creation still
require locks on parent relations. Keep transactions short, time-box lock
acquisition and test effective API access. Inspect the creating role's default
privileges. Require RLS enabled, no policies or public client grants, and only
reviewed runtime grants, including any inherited or bypass-RLS paths. Failure
before commit rolls back the group. After writes begin, disable affected
features and preserve new records for a forward repair.

| Table                    | Prerequisites and acceptance                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| shipment_events          | Orders PK. Verify required actor and detail on future writes and index on order/date/id. Reconcile legacy shipment JSON independently.                                                                                                                                                                                                                                                               |
| notification_outbox      | Orders and products PKs, nullable references and unique (event_key, channel). Verify allowed channel, locale, status, retry bounds and the pending/retry, chronology and order indexes. Keep external delivery disabled. Check retry, ambiguous delivery and lease behavior before activation.                                                                                                       |
| staff_mfa                | Users PK with delete cascade, required encrypted secret on enrollment and enabled default false. Verify account/role eligibility, key custody, enrollment and reset contracts.                                                                                                                                                                                                                       |
| mfa_challenges           | Users PK with delete cascade, hashed-token PK, expiry and user index. Verify one-time challenge and attempt handling under concurrency.                                                                                                                                                                                                                                                              |
| mfa_recovery_codes       | Users PK with delete cascade and composite user/code-hash PK. Verify one-time consumption and that rollback preserves identity consistency.                                                                                                                                                                                                                                                          |
| privacy_requests         | Users PK with delete restriction, required kind and requested default. Verify partial uniqueness per open user/kind, chronology, role separation and existing account-removal workflows. Records authorize review only.                                                                                                                                                                              |
| courier_bookings         | Orders PK. Establish unique idempotency keys, valid state, provider/mode, nonnegative COD and revision, nullable lease fields and matching hashes for retries. Confirm no duplicate active bookings for partially deployed state. Install one-active partial uniqueness and the unique (id, order_id) index before commands. Preserve shipment history and disable provider calls during acceptance. |
| courier_booking_commands | Orders PK and booking composite identity index. Verify UUID command PK, required actor/hash, retry consistency and rejection of cross-order booking links. Keep commands and booking state transactionally consistent.                                                                                                                                                                               |

## Stage 4 — acceptance and recovery decision

Compare a newly captured catalog to the approved transition manifest, including
column completeness, keys, checks, index validity, RLS, ownership and effective
grants. Check row counts, unchanged source fields, approved review-state
changes, stock and reservations, and all references. Confirm anonymous and
authenticated database roles cannot access server-only tables; exercise the
least-privileged application role. Re-run compatibility and drift detection
before moving to any next stage. Require a separate owner decision and recorded
approval for any future history entry or deployment.

On failure, pause writers and retain the run evidence. Roll back in-flight
transactions. For committed work, evaluate an additive forward fix that
preserves any new records. Use the verified restore procedure only under its
separate owner authorization and include post-backup writes in recovery
planning. Never replay source migrations against a partially reconciled
catalog merely because their CREATE statements use IF NOT EXISTS.
