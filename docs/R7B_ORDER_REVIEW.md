# R7B — Order verification and dispatch eligibility

This extends the existing root Next.js/PostgreSQL commerce flow. It does not
activate courier booking, dispatch a real parcel, charge/refund a customer or
change production records. Approval and courier booking are separate operations.

## Operator workflow

Owner, admin and orders staff may review orders. Inventory staff and customers
cannot read private order review details or approve, hold, resume or reject.
HTTP authentication/origin/MFA guards remain in place. Order services also check
and share-lock the current staff role before locking the order. Order handlers
use their latest authentication result for procurement visibility; manual/COD
mutations recheck the locked current role, including a concurrent downgrade.

1. Open **Orders → Today's pending review**. The shortcut filters received dates
   using Asia/Dhaka boundaries and `pending` verification. Use the verification
   selector plus From/To dates for older days, held orders or the full backlog.
   Old rows without a received date remain discoverable in the unbounded-date
   pending filter, rather than being assigned an invented received date.
2. Open **Manage**. Inspect the actual customer/delivery details and product
   availability/preparation readiness. Tick both attestation boxes to approve.
   The server independently locks and checks current products, active status,
   reservation integrity, product delivery restrictions, enabled destination/
   method/weight constraints and the current pickup hub. It never reprices an
   already placed order when checking a changed delivery configuration.
3. **Approve order** records the decision and private actor/checklist/time.
   Awaiting orders become confirmed. Approval alone does not mean packed or
   courier booked: use the existing packing → ready progression. Server checks
   availability again when advancing fulfillment and before initial dispatch.
4. **Hold order** requires an 8–500 character private reason. Reserved stock is
   retained and fulfillment/booking evidence is blocked. **Resume verification**
   returns to pending verification; it does not restore an old approval.
   A previously packed parcel must be reviewed again before dispatch.
5. **Reject order** requires a private reason and cancels a pre-dispatch order,
   releasing its reservation exactly once in the same transaction. It does not
   alter COD payment. Any external courier booking must be cancelled separately:
   the application does not fabricate a cancellation or reverse provider actions.
6. **Reload order (discard review draft)** explicitly reloads a stale snapshot.
   Failed actions preserve the local draft. There is no automatic overwrite or
   automatic retry of a conflicting decision.

`Dispatch eligible` expresses the recorded approval/fulfillment gate in the
loaded snapshot, not a courier booking or a promise of carrier acceptance.
Current availability and reservation checks run again at the write boundary.
A failed-delivery retry does not reserve or consume warehouse stock a second time.

No automatic reservation expiry was added. Hold duration, contact-verification
standards, escalation SLA, discretionary cancellation policy and future external
booking cancellation/provider reconciliation remain owner/business decisions.

## Customer status and privacy

Account and private-code tracking show Bengali/English verification labels:
Under verification, Verification on hold, Admin verified, Order rejected or
Historical verification not recorded. These supplement the existing truthful
fulfillment history; they do not invent a courier event, ETA or GPS position.
Private reasons, staff identities, checklists and revision/history fields are
never included in either customer API projection. Pricing/COD remain unchanged.

## API and concurrency contract

`GET /api/admin/order?id=...` adds `review_status`, `review_revision`, private
`review_history` and `dispatchEligible`. Order lists support a validated `review`
filter, date bounds and filter-scoped keyset cursors.

One action is allowed per `POST /api/admin/order` request:

```json
{
  "id": "GB-example",
  "review": {
    "action": "approve",
    "expectedRevision": 0,
    "checks": { "contactVerified": true, "productsReady": true }
  }
}
```

Use `hold`/`reject` with `reason`, or `resume`, with the loaded revision. A stale
revision returns HTTP409 with no stock, audit, history or notification mutation.
A successful review/fulfillment action advances the order revision. Concurrent
same-snapshot decisions have one winner; duplicates are conflicts, not silently
re-executed commands. Reload and review the actual state before a new decision.

Fulfillment requests use `{id,status,expectedRevision}`. Old status-only
`confirmed`/`cancelled` writes now fail closed: use explicit Approve/Reject.
Manual shipment snapshots retain their existing contract. New booking reference/
dispatch evidence for a pre-dispatch parcel requires approval and packing
readiness. Live provider adapters remain disabled. Existing historical in-flight
records can still receive truthful delivered/return/refund outcomes.

## Additive migration and legacy handling

`013_order_verification.sql` adds three order columns and a review/date index;
prior migration files and financial/inventory/shipment records are unchanged.
Existing awaiting/confirmed/packing/ready orders require explicit verification.
Already dispatched/terminal records are marked `legacy`, with no fabricated
approval, actor or history. A legacy failed parcel needs explicit verification
before another dispatch transition; its original stock consumption is preserved.

The migration was exercised only on disposable test databases. Before any later
authorized release, independently review the migration plan, backup/restore and
legacy backlog against an approved staging environment. No persistent or
production migration/application is authorized by this milestone.
