# R7C courier operations — private manual evidence and closed live transport

Primary future provider: Steadfast. Pathao/other carriers remain manual options.
No live booking, lookup, cancellation, webhook or COD integration is available.
The live adapter is unconditionally disabled; environment flags, constructor
options and HTTP fields cannot authorize activation. Earlier handoff API claims
are historical/unverified, including invoice uniqueness and lookup semantics.
Obtain current official documentation, merchant authorization and separately
approved implementation/testing before any real-provider activation.

## Normal workflow

1. Use the existing R7B contact/readiness checklist, explicit approval, packing
   and ready transitions. Checkout/approval never book a courier.
2. In the existing order's courier panel select the carrier and start one
   **manual** booking attempt. `booking_requested` records intent only; no
   provider is contacted. The order must still be approved and ready, or a
   separately reconciled failed-delivery retry. Current product/destination and
   carrier rules are checked server-side.
3. Book externally through the merchant's approved procedure. If uncertain,
   mark the outcome unknown and stop. Do not create another external parcel.
4. Independently verify the reference, tick the attestation and confirm it in
   this panel. `manually_recorded` means staff evidence, never API success or
   pickup. Confirmation requires the current shipment snapshot. A stale form
   receives409; omitted attestation/snapshot receives400.
5. Physical dispatch remains a separate explicit order action. Existing stock
   consumption and COD collection/settlement remain separate. Neither a
   reference nor provider/DB failure changes payment or consumes stock.

Manual shipment/cost editing retains its existing snapshot contract. Unresolved
attempts cannot be bypassed through that old endpoint. A direct manual reference
save without an existing attempt still records honest manual evidence. Notes/
fee corrections do not book another parcel. Local manual drafts survive failed
booking/reconciliation requests and server refreshes; use **Reload shipment
(discard draft)** explicitly before editing the latest persisted shipment.

## Unknown, crash and provider-failure recovery

`booking_requested`, `processing`, `outcome_unknown`, `reconciliation_required`
and unresolved inherited cancellation states block another attempt, physical
dispatch, Hold and Reject. Reservations remain intact. Use **Unresolved courier
bookings** across dates; the shortcut clears other filters and supports private
filter-scoped pagination. Restart and earlier command receipts never reset this
state. The worker records intent before its bounded fixture call and never
holds a DB transaction across the call. No live adapter currently submits it.

A processing lease blocks concurrent resolution while a fixture call is still
in flight. Lease expiry is not evidence of rejection and does not retry or clear
anything automatically. An owner/admin must investigate. A timeout, duplicate
invoice, unparseable result, provider5xx, unexpected error or storage failure
after success requires reconciliation. A missing/404/inconclusive lookup is
never proof of absence. A known typed pre-acceptance rejection permits only a
new deliberate attempt, not automatic retry. Completed receipt replays return
the original booking's current state, without another submission/lookup.

- Verify a real reference and record it with the current snapshot. Truthful late
  evidence can be retained after product rules change; dispatch still rechecks
  availability/carrier compatibility.
- Only owner/admin may attest that no booking exists, with independent evidence,
  checkbox and private reason. `known_rejected` then permits a deliberate new
  key/attempt. Ordinary orders staff cannot clear uncertainty.
- Only owner/admin may start cancellation review. First use **Pause dispatch
  for external cancellation** with the current booking/snapshot and a reason.
  The pause and physical dispatch race under the same revision/order lock; only
  one wins. If dispatch already won, do not assume the parcel can be cancelled.
  Once paused, perform/verify cancellation externally, then submit the current
  booking ID/snapshot, fresh attestation and reason. Ordinary reference
  confirmation/absence claims cannot clear a cancellation fence. If cancellation
  was not completed, a supervisor may independently verify that the existing
  reference remains active and use **Verify booking remains active**; this
  removes only the pause and creates no new external booking. This records
  `cancel_confirmed`; it sends no cancellation, cancels no order and releases
  no stock. Failed-delivery rebooking requires closure of the previous booking;
  its existing stock-consumption marker prevents a second deduction.

Cancellation retains references/history. A cancelled current reference cannot
justify dispatch. Clear it explicitly after verified cancellation or verify a
new attempt; notes/cost annotations cannot resurrect a cancelled reference.
Legacy references are preserved. A supervisor snapshot-based pause can protect
an inherited reference before external cancellation; verification/resume retain
the original JSON/provider identity. External cancellation verification is
required before a new attempt or Hold/Reject. Unknown legacy
provider names are classified manual without rewriting the original shipment.

## API, privacy and financial units

Existing `/api/admin/dispatch/book`, `/api/admin/dispatch/reconcile` and their
admin/order action variants remain, with strict fields. HTTP commands require a
UUID `idempotencyKey`; retries reuse actor, key and exact payload. Modified
payload/order/actor under that key conflicts. Read current role under a share
lock before order locks; compare review revision and shipment snapshots where
applicable. Separate private receipts and a unique active-attempt index prevent
partial/duplicate intent commits across concurrent orders/admins.

New book mode `manual` records intent; automatic mode has no live implementation.
Only explicitly injected fixture adapters can exercise processing/results in
isolated tests. Fixture confirmations are labelled `fixture`, not real automation.
Raw responses/errors/credentials are not persisted as booking evidence or logs.
Error categories are bounded; recursive redaction covers arrays and free-form
personal/raw fields. The public tracking/account projection excludes private
booking histories, actors, receipt keys, error details and customer duplicates.
Customer requests cannot filter by private booking state.

Money stays integer **poisha** in orders and courier_bookings.cod_amount. The
fixture adapter boundary receives **BDT = poisha /100**. Recording/confirming a
booking never changes COD payment status or actual manual courier fees.

## Migration and release gates

Original WIP migration014 is immutable. Additive015 adds revision/mode/history,
worker leases, one-active uniqueness and order-bound private receipts. It creates
no fabricated bookings or historical approval. Conflicting inherited active rows
make015 fail transactionally for explicit review; no record is deleted/demoted.
Both tables retain RLS and revoked public/anon/authenticated access. Filtered
ledger visibility fails readiness/booking/dispatch closed; do not disable RLS to
repair configuration. An authorized operator must assess the private server role.

Only owned disposable PGlite/PostgreSQL are used here. Persistent migration,
staging/backup approval, real account/provider operations, credentials, external
reconciliation procedures, escalation SLA, merchant coverage/pricing acceptance
and production release approval remain separate. App keys do not guarantee
exactly-once operations in an external portal. Do not invent provider remote
idempotency/cancellation guarantees. No R7D, deployment, main merge or PR12 change.
