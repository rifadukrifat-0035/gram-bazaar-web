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

## Cycle2: independent adversarial scenarios

Native PostgreSQL/API tests now submit two authenticated concurrent shipping and
shipment writes against the same snapshots: exactly one200 and one409, with one
shipment event. New PGlite cases prove a stale inventory draft cannot overwrite a
newer owner cost, malformed snapshots cannot bypass enforcement, and expired
completion before recovery or nonboolean provider confirmation cannot claim
success. Nine correction-focused PGlite cases passed. Actual pg.Pool concurrency
and API cases passed again (unrelated product B5.65ms before release in that run).
Added native concurrent duplicate-event identity verification for final execution.

Reviewed the corrected lock ordering, exact request-key/hash/owner checks, cart
fence, lease-token/expiry/state predicate, SQL projection allowlists, invoice/COD
fields, gallery compatibility and UI draft/reload behavior. No additional serious
implementation defect was found in cycle2; its changes strengthen independent
regressions rather than weaken assertions. No third implementation correction
cycle was required after these passing cases. Final full suite follows.

### Coverage refinement during final validation

The retained inventory purchase-rule test now sends a valid cost-free/gallery-free
inventory payload as an allowed control before asserting that changing purchase
policy is forbidden. This ensures its rejection is attributable to the intended
rule, rather than an earlier private-field guard. All original stock/gallery and
policy assertions remain. The complete unit/API suite was rerun afterward:99/99
passed; typecheck and lint passed again. Application implementation remained
unchanged during the full browser regression.

## Exact correction file inventory

Compared with starting revision f3db510882c70b29f772db94198b9adfe6dac3bb:

| File | Purpose |
| --- | --- |
| components/Admin.tsx | Hide procurement input and omit inventory cost writes |
| components/admin-data.ts | Role-aware optional private cost fields |
| lib/api/handlers.ts | Mandatory snapshot guards and explicit private projections |
| lib/orders.ts | Submission-key lock and consistent product ordering |
| lib/outbox.ts | Current lease authority, strict confirmation and truthful counters |
| lib/shipments.ts | Explicit missing/stale snapshot conflict message |
| lib/shipping-rules.ts | Explicit missing/stale snapshot conflict message |
| scripts/verify-r5-review-postgres.mjs | Owned network-disabled actual-application database runner |
| scripts/verify-r5-review-postgres.ts | Native API/checkout/cart/outbox concurrency and measurements |
| tests/r5-review.test.ts | Nine focused correction/privacy/lease regressions |
| tests/e2e/r5-review.spec.ts | Two independent admin sessions and inventory privacy workflows |
| tests/gallery.test.ts | Cost-free inventory fixture with retained gallery assertions |
| tests/r5-delivery.test.ts | Mandatory snapshots and safe field-preserving legacy contract |
| tests/r5-inventory.test.ts | Valid inventory control before purchase-policy denial |
| docs/ARCHITECTURE.md | Corrected locking, projections and native verification boundaries |
| docs/PROGRESS.md | Correction checkpoints and final status |
| docs/R5_ACCEPTANCE_MATRIX.md | Independent-review acceptance entries |
| docs/R5_FILE_INVENTORY.md | Complete R5 inventory including review corrections |
| docs/R5_OPERATIONS.md | Required snapshots, role impact and completion semantics |
| docs/R5_REVIEW.md | Pointer superseding the initial R5 handoff |
| docs/R5_REVIEW_CORRECTIONS.md | Reproduction, reviews, evidence and exact handoff |

ShippingSettingsForm.tsx and ShipmentEditor.tsx were inspected and retained:
they already supplied snapshots, retained drafts on errors and offered explicit
reload/discard controls. Browser tests now independently demonstrate that behavior.

No migrations, dependency manifests, hosting-preview or design-studies changed.
No production migration, credentials, business data, real messages/bookings,
merge or deployment were used. Future rollout must coordinate older checkout
server versions that use the previous lock protocol; the database request-key
uniqueness constraint remains the final duplicate-order protection.

## Final correction-release acceptance

| Command | Actual final outcome |
| --- | --- |
| npm test | 99/99 PASS; rerun after the final inventory control refinement |
| npm run typecheck | PASS; rerun after final test refinement |
| npm run lint | PASS; rerun after final test refinement |
| NEXT_TELEMETRY_DISABLED=1 npm run build | PASS |
| CHROMIUM_PATH=/usr/bin/chromium NEXT_TELEMETRY_DISABLED=1 npm run test:e2e | 90 PASS, six intentional duplicated viewport/project skips, zero failures;5.4m |
| node scripts/verify-r5-postgres.mjs | PostgreSQL17.11 fresh/repeat/legacy/SQL compatibility PASS |
| node scripts/verify-r5-review-postgres.mjs | PostgreSQL17.11 actual pg.Pool/API concurrency PASS |
| git diff --check | PASS |

Final native run: unrelated product B completed in11.17ms before product A's lock
was released (total fixture51.91ms), compared with the measured starting global
lock wait501.28ms. Concurrent authorized shipping/shipment writers yielded one200
and one409; concurrent duplicate event keys yielded one internal/email/SMS row
each. Same-key retry/conflict, stock limits, deterministic ordering, cart fence,
single dispatch and outbox lease/claim checks passed. No production benchmark,
Supabase deployment or live provider compatibility is claimed.

The full browser suite retained all R3 gallery/CMS/media and R4 bilingual/design,
shopping, account, COD, tracking, staff and financial regression coverage. New
review browser cases passed in both desktop and Pixel7 Chromium. Required widths
320/360/390/768/1024/1440 remain covered. The six skips only divide retained R4
viewport cases across input projects; no meaningful assertion was disabled.

Logs: `/tmp/gram-r5-corrections-final-*`, with the last unit/static reruns named
`*-unit-verified.log`, `*-typecheck-verified.log`, `*-lint-verified.log`.
Before-fix evidence: `/tmp/gram-r5-review-reproduction.log` (seven new failing
cases) and `/tmp/gram-r5-review-pg-before.log` (measured global serialization).
Intermediate failures and their fixture/coordinator corrections are recorded above.

## Delivery boundary

Existing PR11's Git ref was independently verified at the starting f3db510 revision.
Both GraphQL and a normal REST read returned Forbidden, so review comments,
description and live Draft boolean could not be read or changed through that API.
No new PR or readiness-state mutation is attempted. The final task handoff records
the exact pushed correction SHA and verified existing PR head after branch update.
Main was not merged, reset or deployed; no force push or production provider work.

Verdict for corrected code: READY FOR INDEPENDENT CODE REVIEW. Hosted identity/RLS,
production rollout, provider activation and R6 policies remain separate gates.
