# Step 3.2D.9 — source-only legacy reconciliation

Evidence date: 2026-11-17. Base and fetched D7 branch head both exactly
`d3b8b633599993f639aa514bf1ffda293dfb8699`. Work branch:
`feat/step-3-2d9-legacy-recovery-reconciliation-20261117`.
R6/R7 source, migrations and backup protections are preserved. This milestone
does not migrate, synchronize or back up the real database.

## Evidence and reproducibility

[Migration manifest](STEP_3_2D9_MIGRATION_MANIFEST.json) records every filename and
SHA-256 plus the actual fresh PostgreSQL 17 target catalog: column types,
nullability/defaults/identity/generated state, PK/FK/unique/check definitions,
index definitions/validity, RLS, policies, triggers, functions, extensions,
effective table ACLs, schema owner/ACL and schema-scoped default privileges.
It is produced by executing SQL directly in a network-none, tmpfs-backed
disposable container, without the application migration runner or a ledger.
The expected table owner is conditional on the executing role: the fixture
uses postgres; the migrations do not explicitly assign table ownership.

[Reconciliation matrix](STEP_3_2D9_RECONCILIATION_MATRIX.json) contains one row
for each of the 23 target tables and all requested comparison categories.
Its expected definitions come from that manifest. The historical side is
only the owner's supplied catalog summary; no fresh Supabase connection occurred.
The source repository's architecture, R5 migration notes, R6 migration/recovery
runbooks, R7 branch reconciliation and staging compatibility documentation were
reviewed. They do not supply a reliable full legacy column snapshot.

Reproduce with `node scripts/verify-recovery-postgres.mjs` and
`node scripts/reconcile-legacy.mjs --check`. Intentional regeneration uses
`node scripts/verify-recovery-postgres.mjs --write-manifest` then
`node scripts/reconcile-legacy.mjs --write`; inspect resulting diffs before accepting.
No connection string or target argument is supported. The local PostgreSQL image
must already exist; the new runner uses `--pull=never`.

## Actual migration order and semantic assumptions

| File inspected, in lexical/numeric order | Relevant behavior or future migration hazard |
| --- | --- |
| `001_initial.sql` | Ten initial tables, three indexes, text identifiers, JSON snapshots, integer prices/stock, stock/reservation checks. IF NOT EXISTS does not validate inherited shapes. |
| `002_customer_tools.sql` | Media, carts, preferences, customer notes, reviews; review rating and order/product uniqueness. |
| `003_security.sql` | Revoke PUBLIC/anon/authenticated access, executing-role and selected provider-role default privileges; RLS on all 15 tables, no policies. Some provider-role default-privilege changes may be skipped on insufficient privilege. |
| `004_product_gallery.sql` | JSON gallery defaults; retain primary image. |
| `005_media_chronology.sql` | COALESCE timestamp/id expression index; null legacy dates sort last. |
| `006_cart_revision.sql` | Cart revision and update timestamp defaults; preserve items. |
| `007_inventory_rules.sql` | Quantity/quarantine fields, movement reconciliation fields, indexes and checks. Constraint-name-only lookup is not full structural validation. Existing incompatible values can reject checks. |
| `008_delivery_workflows.sql` | Delivery JSON and shipment event table/FK/RLS. |
| `009_notification_outbox.sql` | Locale, outbox state/check/unique/FKs/indexes/RLS. External delivery remains disabled. |
| `010_operations_reporting.sql` | Nullable private cost breakdown, chronological/customer indexes. |
| `011_r6_privileged_mfa.sql` | Session marker, three private MFA tables. Encrypted MFA blobs require separately controlled application key recovery; no contents read here. |
| `012_r6_privacy_requests.sql` | Review queue, restricted user FK, partial uniqueness, no deletion of users. |
| `013_order_verification.sql` | Review metadata and an UPDATE marking historical non-pending dispatch states legacy. Requires explicit field-level preservation/change expectations. |
| `014_courier_dispatch.sql` | Durable booking state, unique idempotency key, private recipient JSON; no provider calls. |
| `015_courier_dispatch_safety.sql` | Refuses duplicate active bookings, partial unique/index identity, composite FK, command records and leases. Preserve immutable published filename/checksum. |
| `016_product_package_metadata.sql` | Nullable package value/shipping weight, unit defaults and checks. Volume is descriptive; unknown shipping weight stays unknown. |

The target has **23 tables, 182 columns, 23 PKs, 19 FKs and 52 indexes**.
All 23 have RLS enabled, no public policies and no user-defined public table
triggers. No source-created functions or explicit extension dependencies occur.
These are fresh target results, not evidence those migrations ran on legacy.

## Reconciliation conclusions

`verified-match` means a comparison is supported at the stated historical
granularity; it does not mean current live verification. `verified-difference`
requires positive evidence on both sides. `inferred` identifies conditional
source behavior. `unknown` blocks operational acceptance. `not-applicable`
means there was no historically observed table to compare.

All 15 observed table names exist in the target: audit, carts, categories,
customer_notes, events, inventory, media, orders, preferences, products,
rate_limits, reviews, sessions, settings and users. PK presence, RLS-enabled
status, absence of policies and absence of user table triggers match for these
tables. All nine supplied FK source-column/target-table relationships match:
carts.user_id→users, inventory.product_id→products, orders.user_id→users,
preferences.user_id→users, products.category→categories, reviews.order_id→orders,
reviews.product_id→products, reviews.user_id→users and sessions.user_id→users.
Target-column identities, FK actions, validation and deferrability on legacy
are unknown. Historical table ownership is postgres; fixture ownership matches
conditionally, without asserting the intended future runtime should own tables.

Verified differences are the aggregate counts (15→23 tables, 88→182 columns,
15→23 PKs, 9→19 FKs, 22→52 indexes), plus eight historically absent tables:
shipment_events, notification_outbox, staff_mfa, mfa_challenges, mfa_recovery_codes,
privacy_requests, courier_bookings and courier_booking_commands. Aggregate
column differences do **not** identify a missing or additional legacy column.
For absent tables the column comparison is not applicable; for all observed
tables it is unknown. No legacy column/type/index/check/unique definitions are
invented or inferred from the initial-schema synthetic fixture.

The historical Supabase migration listing is empty and public.schema_migrations
is absent; managed-schema history is separate. Applied version/checksum history
therefore remains unknown. Do not adopt a baseline, create a migration ledger or
mark files applied. Historical approximate record estimates are not a current
count and were not independently verified by this work.

## Minimum safe recovery scope

Before migration, preserve **the actual legacy public schema and its data**, not
merely the intended target. Include all 15 tables, all 88 historically counted
columns (fresh definitions still required), all 15 PKs, nine FKs and 22 indexes;
inventory all additional current objects rather than excluding them by assumption.
Capture exact data types/domains/enums/collations, defaults, sequences and state,
nullability, unique/check/exclusion constraints and validation, partial/expression
index definitions and validity, dependencies, RLS flags (including FORCE state),
policies (historically zero), function/trigger definitions if now present, owner,
schema/table/sequence/function grants and default privileges. Role definitions
and membership/privilege mappings require a separately controlled, password-free
inventory: pg_dump does not create roles. Ownership restoration must use reviewed
object owners and a separate least-privilege application identity; never silently
discard owner/ACL information or substitute a superuser runtime.

Use one consistent public schema/data snapshot with a protected, independently
selected manifest binding source identity, time/recovery point, scope, source
revision, tool versions, schema fingerprint, archive checksum/authentication and
explicit exclusions. Future integrity evidence must reconcile per-table counts,
keys/FKs, unique/check rules and application aggregates without exposing rows.
Orders, inventory, reservations, quarantine, totals/idempotency, reviews, sessions,
media references and private settings must survive as approved; archive encryption
does not establish completeness or business correctness. RPO/RTO, retention,
independent read-back, key custody and restore authority are still owner gates.

Record the historical installed versions: plpgsql 1.0, pgcrypto 1.3, uuid-ossp 1.1,
pg_stat_statements 1.11 and supabase_vault 0.3.1. Determine current schemas,
dependencies, binary availability and provider-supported compatibility before
restore; do not install/upgrade all extensions blindly. The fresh target only
needs built-in types/functions and plpgsql 1.0. This cannot prove legacy expressions
have no external dependencies. A public-filtered archive is not dependency closure.

## Provider-managed scope and exclusions

Keep auth (27 tables/16 RLS), storage (10/10), realtime (3/1), vault (1),
extensions, graphql, graphql_public and pgbouncer separate. No cross-schema FKs
were historically found; that does not exclude type/function/trigger/publication
dependencies. Public users/sessions implement application authentication in source;
do not infer an Auth linkage from matching names.

Auth requires a version-compatible, provider-supported identity/session/role and
external OAuth/configuration recovery procedure. Generic copies of managed tables
or their migration histories can break provider invariants. No account records or
tokens were inspected. Storage metadata must reconcile with separately protected
object bytes, bucket policies and provider configuration. Historical buckets,
objects and buckets_vectors counts were zero; do not treat that as a current
empty-storage guarantee. No object bytes were accessed.

Realtime publications, replication/authorization and service configuration need
provider-supported reconstruction, not blind service-table restoration. Vault
encrypted values depend on provider key custody and extension/service compatibility;
never export decrypted secrets or assume ciphertext alone is recoverable. Extension
installation, managed roles, network/service settings and application environment
are separate reviewed procedures. The current public-only backup plan remains a
partial logical archive and `completeSupabaseRecovery` remains false.

## Future non-destructive sequence — design only

1. Obtain explicit owner scope/identity authorization and independently verified,
   recoverable encrypted backup evidence before any migration decision.
2. Approve a consistent recovery scope, exclusions, dependency/role mapping and
   recovery point; unresolved dependencies block the window.
3. Rehearse restore into a separate approved destination with provider procedures
   where needed, independent archive read-back, custody and measured RPO/RTO.
4. Obtain a new owner-approved **read-only catalog-only export**, with no customer
   rows or secrets, to close every unknown listed below immediately before planning.
5. Construct a synthetic legacy fixture from those verified definitions and
   non-identifying edge cases; dry-run reviewed additive deltas. Do not replay
   001–016 automatically or adopt legacy as their baseline.
6. Check row/key preservation and FK invariants before/after each transaction;
   explicitly approve migration013's semantic change and preflight migration015
   conflicts. Stop on incompatible defaults/checks/names/types or ambiguous data.
7. Validate RLS, roles, grants, default privileges and runtime compatibility under
   real intended role mappings; deny public access, avoid owner runtime privileges.
8. Set go/no-go checkpoints before each delta. Prefer compatible app rollback or
   additive forward repair; preserve latest writes. A restore requiring data loss
   or outage is a distinct owner decision, never an automatic destructive rollback.
9. Run checkout/COD, stock reservation/dispatch/return, order review, courier
   idempotency, private reporting, login/MFA, privacy and media regressions.
10. Present exact SQL/diff, restore evidence, expected row changes and rollback or
    forward-recovery decision to the owner for explicit approval **before any live
    mutation**. This milestone supplies no such approval and executes no live step.

## Unknowns blocking real readiness

The smallest next owner-gated operation is a fresh read-only catalog export,
limited to definitions and security metadata. It must include all column/type/
default/nullability definitions, PK/FK target columns/actions/validation, all index/
unique/check definitions, policies/RLS flags, functions/triggers/dependency graph,
roles without passwords or account contents, memberships, ownership/grants/default
privileges, extensions/versions/schemas, publications and migration-history metadata.
It must inventory new/dropped objects and recheck cross-schema dependencies. Do not
retrieve Vault contents, role passwords, customer records, Auth tokens or Storage
bytes. Current row counts/integrity remain a separate future approved operation;
the catalog export alone cannot prove recoverability. Until unknowns are resolved,
scope approval, real encrypted export/custody/read-back and a separate authorized
restore rehearsal remain blocked. No live backup executor is enabled by this work.
