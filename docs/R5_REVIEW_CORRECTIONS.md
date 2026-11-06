# R5 independent-review corrections

Starting branch `feat/r5-advanced-commerce-automation`, clean revision
`f3db510882c70b29f772db94198b9adfe6dac3bb`. Existing Draft PR supplied by the owner:
https://github.com/rifadukrifat-0035/gram-bazaar-web/pull/11. Read access to GitHub
GraphQL returned Forbidden; the uploaded checklist is the review authority for
this correction task. No new PR, merge, deployment, provider activation or real
database access is authorized or performed.

## Cycle 1: reproduced defects and corrections

Seven new disposable PGlite regression cases initially failed against the
starting implementation. They reproduced missing-snapshot shipping/shipment
writes, procurement cost disclosure and stale outbox completion authority.

- Shipping and shipment mutation snapshots are now mandatory under the existing
  row locks. Missing or stale snapshots return HTTP409; malformed snapshots are
  invalid input. There is no unguarded legacy-writer path. Existing UI already
  retained failed drafts and supplied explicit reload/discard controls; two
  independent authorized browser sessions now prove those controls and successful
  reconciliation on desktop and mobile. Legacy reads and field-preserving writes
  remain supported, but writers must first read and submit the current snapshot.
- Explicit product projections disclose procurement cost only to owner/admin.
  Order detail excludes aggregate procurement cost for orders staff; private cost
  breakdown snapshots remain absent from public/customer responses. Orders staff
  retain customer-facing totals, COD state and actual manual courier cost because
  those fields support their existing fulfillment/invoice/booking record duties.
  Inventory edits omit cost; the locked current server cost is preserved. Requests
  attempting to supply inventory cost are denied (including cost-guessing echoes).
  Supported UI/fixtures were updated; inventory/gallery preservation still passes.
- Checkout locks only `hashtextextended(request_key,42175)` rather than one global
  key. Same-key retries remain serialized and validated against request hash and
  owner. Existing user/product/cart locks remain; product ordering is consistently
  lexical for checkout and dispatch/cancellation. Hash collisions can add waiting
  but cannot weaken correctness. No schema change is required.
- Outbox completion requires the same lease token, processing state and an
  unexpired wall-clock lease, with RETURNING confirmation. Lost workers cannot
  revive unknown records or increment confirmed/retry counters. Expired own
  processing claims become unknown. Timeout promises that complete late already
  remained unknown without another send: that case was a verified non-defect.
  All actual external sending remains disabled; adapters are injected only in
  isolated tests. Retry backoff/attempt limits and event uniqueness are retained.

## PostgreSQL application evidence

The new `scripts/verify-r5-review-postgres.mjs` creates its own network-disabled,
UUID-named PostgreSQL17 container with tmpfs data, no published ports, and mounts
only runtime/source/dependencies read-only. The guarded TypeScript harness runs
actual application `pg.Pool` service transactions over the container Unix socket.
It never reads production DATABASE_URL or mounts .env files. Container cleanup
runs in finally.

Before correction: with product A held, unrelated product B could not complete
before release; observed wait501.28ms (intentional500ms hold), total531.85ms.
After correction: B completed before release in5.73ms, total28.16ms in the same
controlled fixture. This demonstrates removed unrelated serialization; it is
not a production throughput benchmark. PostgreSQL17.11 application checks passed
same-key retry/conflict, one reservation/order, shared-stock contention, reversed
input ordering, post-checkout stale cart rejection, one dispatch consumption,
simultaneous outbox claims and late lost-lease no-send quarantine.

The first native cart test assumed JavaScript invocation order also determined
connection lock-queue order. That assumption failed: a legitimate edit could win
before checkout. The harness now observes checkout waiting on the account row
before starting the specifically post-checkout stale writer. This was a test
coordination defect, not evidence of cart resurrection.

Cycle1 initial full unit run also found an inventory/gallery fixture echoing the
newly restricted cost field. Removed that field from the inventory request while
retaining every original gallery/stock assertion. Final cycle1:97/97 unit/API,
typecheck, lint and production build passed;6/6 new two-session/role browser checks
passed in14.3s. No assertion was disabled.

## Remaining review and release validation

Cycle2 will exercise concurrent native API snapshot writes, stale inventory edits
after owner cost changes, stricter provider confirmation and ownership conflicts,
then run the full final suite. Final results supersede intermediate checkpoints.
