# R5 additive migration and rollback notes

Only disposable local development migrations are authorized in this task.
No migration was run on Supabase or another real business database.

## 006_cart_revision.sql

Adds carts.revision (integer, default 0, not null) and updated_at. Existing JSON
items are not rewritten; legacy cart/address data is retained. ALTER TABLE takes
a schema lock; schedule and measure against a disposable copy before any future
production approval. R5 cart writes lock the user row then the cart row, including
the first insert, and compare expectedRevision. Normal orders keep integer money
and bulk-gram reservations unchanged.

Fresh and repeated migration initialization is tested in disposable PGlite;
PostgreSQL 17.11 multi-connection SQL validation passed in R5F. Roll back application
code first and retain new columns and cart data. Do not drop/truncate carts or
addresses. Old unversioned clients add/max-merge instead of replacing a newer
cart and should reload the updated client before cart removal/replacement.

## 007_inventory_rules.sql

Adds minimum/maximum/step package rules with defaults 1/50/1, quarantine grams
(default 0), and explanatory/balance/hash metadata on the existing inventory
ledger. Sellable stock/reservations and historical movements are not rewritten.
New constraints enforce valid quantity ranges; indexes support per-product
movement/return lookup and awaiting-order aging. Schema locks and index builds
must be evaluated on disposable PostgreSQL before future production approval.

Quantity rules apply to package count per product/weight; duplicate request lines
are aggregated before enforcing them. All weights still draw from shared grams.
Quarantine is outside sellable on-hand stock; received returns do not automatically
replenish it. A returned-order receipt cannot exceed its immutable order snapshot.
Only owner/admin may approve resale; inventory staff may record explained stock
movements. Existing product stock edits now require an eight-character reason
when the balance changes. Old callers omitting quantity rules preserve configured
values; old images/galleries/addresses remain unchanged.

Rollback the application while retaining the additive columns and ledger. A
legacy app does not understand quarantine or new constraints: pause adjustments
and do not automatically transfer quarantine into sellable stock. Retain all
movement reasons and snapshots for reconciliation; never drop ledger data.


## 008_delivery_workflows.sql — accepted in R5C

Adds optional delivery_rules JSONB (default {}) and shipment_events with order
foreign key, actor, private detail and timestamps. Existing products retain normal
shipping by default; existing shipment JSON is preserved. The event table has an
order/time index, RLS enabled and public/anon/authenticated access revoked.
Fresh/repeated initialization is covered by the 72-test disposable PGlite run;
PostgreSQL 17.11 verification and 32 delivery/inventory/storefront browser checks passed.

Retain columns, shipment records and audit events during rollback. Revert the
matched application before migration rollback; do not drop private operational
history. Legacy applications cannot enforce the new optional restrictions, so
pause affected product ordering if a future rollback is approved. No production
migration is authorized or performed by this task.

## 009_notification_outbox.sql

Adds order locale (Bengali legacy default) and private RLS-protected notification outbox. Unique event/channel identity; pending, chronology and order indexes. Disabled external defaults; internal acknowledgment separate. Repeat initialization retains rows and processing state. Production application is owner-controlled and was not performed. Rollback: disable consumers and leave additive table/column in place to preserve event history; do not drop recorded data.

## 010_operations_reporting.sql

Adds nullable private orders.cost_items snapshots; no invented historical backfill. New orders record immutable product/category/revenue/cost/grams separately from public items. Legacy aggregate orders.cost remains valid; missing per-product breakdown is counted explicitly. Adds chronological expression, owned-history and normalized-phone seek indexes. Existing product/media/gallery/customer rows remain unchanged. Building indexes can lock large production tables; production staging/online indexing needs owner review. Rollback application consumers and retain additive data/indexes; no destructive rollback was run.

## Final compatibility evidence

`node scripts/verify-r5-postgres.mjs` passed on PostgreSQL 17.11, including fresh/repeated/legacy initialization, new defaults, outbox event uniqueness, independent SKIP LOCKED claims, competing stock-reservation row locks, customer/order chronology indexes and Dhaka DST-independent boundaries. It creates only its own UUID-named, network-disabled, tmpfs container with no published ports and removes it in finally. It never reads production DATABASE_URL or .env files. PGlite unit suites independently validate actual service/API behavior; native PostgreSQL evidence remains SQL-level rather than app pg.Pool or Supabase production certification.
