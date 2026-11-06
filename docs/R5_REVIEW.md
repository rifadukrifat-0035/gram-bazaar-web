# R5 implementation and review record

## Repository, environment and baseline

Started clean on the R4 task branch, fetched main, verified merge
`bfb11a3993ba7cfd05f31e7e59e249a3339cc4e8` and created
`feat/r5-advanced-commerce-automation` from origin/main. Node 24.22.1,
npm 11.9.0, Next 16.4.3, React 19.3.1; installed dependencies retained.
Baseline: 52 unit/API tests and 58 browser tests passed, with six intentional
width/input-project skips. Typecheck, ESLint and production build passed.

The managed runtime reports enforced restricted networking, no production
secrets/identities configured. Existing guarded E2E server creates its own unique
temporary PGlite directory, permits only the test sentinel database URL and
removes its own data. Unit suites create separate disposable PGlite directories.
No production setup, real customer data, Supabase connection or external sending.

## R5A implementation boundary and policy

- Migration 006 only adds cart revision/timestamp columns; items and addresses
  are preserved. Existing array GET remains; `?versioned=1` adds a snapshot,
  revision, account ID, current public product metadata and reconciliation issues.
- Versioned writes require expectedRevision and the authenticated account ID;
  stale replacements return 409. The account row lock serializes first inserts
  as well as updates. Legacy unversioned writes conservatively add/max-merge;
  they cannot destructively replace a newer cart. Updated clients use revisions
  for removal/replacement. Legacy clients should reload after deployment.
- Merge identity is product ID + package grams; quantity takes the maximum,
  bounded at 50, rather than summing on login. At most 30 packages. Current
  catalogue price/eligibility, server checkout and stock locks remain authoritative.
- Browser guest storage contains guest items only. Account drafts use account-ID
  keys and are never imported into another account. Auth broadcasts and focus
  refresh invalidate stale identity; cart requests bind owner IDs and generations.
  Older unowned R4 browser carts are preserved separately with an explicit
  "restore only if yours" action, never silently assigned to a new account.
- Conflicts retain local drafts and stop automatic writes. Reload explicitly
  discards local changes. No unbounded automatic retry loop. Scoped drafts retain
  edits during the save debounce or a failed network request.
- Owned reorder rebuilds a draft from current public products, quantities,
  package weights, stock and price. Unavailable items are reported, not purchased.
  Recently viewed stores only eight public product IDs in the browser, with explicit clear and no tracking calls. Address editing keeps legacy strings and checkout selections remain explicit;
  manual edits clear a stale saved-address selection.
- Catalogue suggestions use native datalist and matching current products;
  related links use real category metadata, without fabricated popularity.
- Authenticated checkout removes purchased saved packages transactionally and
  advances the cart revision even before its first save, preventing delayed
  pre-checkout writes from resurrecting purchased items. Idempotent retries do
  not clear another cart twice or return another account's saved order.

## R5A package defect/fix record

| Severity | Evidence / issue | Correction / retest |
| --- | --- | --- |
| Low | First typecheck found an unannotated products callback. | Added typed public product projection; typecheck passed. |
| Medium | Initial browser test polled a protected cart before login completed. | Await the actual signed-in heading before checking the API; no assertion disabled. |
| High | Fast full-page navigation after an account add could lose the draft before the debounced write. | Account-scoped draft persistence, base revision checks and explicit conflict handling; corrected browser checks passed. |
| High | A delayed first cart insert could run after checkout if no cart row existed. | Checkout creates/advances the revision fence in its own transaction; focused unit regression added. |
| High | Cross-tab cookie changes could leave old account state visible or accept a mismatched delayed GET. | Auth invalidation, account/generation guards and snapshot account IDs; corrected browser checks passed. |

The discovery test also caught the expected semantic role change from textbox to native combobox after adding datalist. Updated the search assertions to the actual accessible combobox role.

Initial focused browser run: 26 passed / four failed (two scenarios in both
projects). Failures were diagnosed, not hidden by longer timeouts. R5A final package evidence: **59 unit/API tests passed**, typecheck/lint/build passed, **18 focused R5A/R4 browser checks passed** (desktop/mobile, 58.0 seconds). The earlier corrected R5A + existing storefront run passed 30 checks. An exact-text address assertion also exposed that address text shared its container with action buttons; address content now has its own paragraph.

## Remaining packages and review passes

R5B–F are not yet complete. Two consolidated adversarial review/fix passes and
the final complete suite will follow the implemented packages. No production
readiness or live-provider success is claimed. See R5_ACCEPTANCE_MATRIX.md.

## R5B implementation and package review

Migration 007 adds backward-compatible package defaults, separate unsellable
quarantine and append-only ledger metadata. Server checkout aggregates duplicate
product/weight counts and enforces min/max/step under the existing stock locks.
Cancellation/dispatch aggregate products and lock them in sorted order. The
Inventory workspace shows real balances, explained movements and awaiting-order
aging. Preorders and automatic COD expiry remain disabled; no reservation is
freed merely because it is old.

Damage moves available stock to quarantine; spoiled stock leaves sellable balance;
received returns are capped by their immutable returned-order quantities. Resale
requires owner/admin approval. Adjustment keys and request hashes make exact
retries idempotent and reject changed replays. Reasons, actors, deltas and known
new balances are retained; historical unknown balances are not invented.

Review/test corrections: retained exact tab-role assertions while adding the new
Inventory permission; the legacy-client configuration test now truly omits the
new fields rather than explicitly resetting them. Old gallery fixtures provide
an explicit stock-change reason while preserving all association assertions.
Native select tests use accessible combobox names; cross-project fixture names
are unique rather than selecting the first of duplicate records. Initial focused
browser run passed 12/14 cases; the final corrected run passed **14/14** R5B/shopping/gallery cases (desktop/mobile, 53.8s). **66 unit/API tests**, typecheck, lint and build passed. Rendered desktop/mobile inventory and quantity captures were inspected.


## Historical R5C temporary execution-limit checkpoint (superseded below)

At that temporary checkpoint, R5C source was present but **not package-accepted or committed**. Migration 008
adds optional product delivery rules and a private/RLS-protected shipment event
history. The current source adds shared legacy-compatible zone quoting,
product/method/destination/weight restrictions, optional courier compatibility,
manual shipment history and optimistic shipment/settings saves. Public tracking
strips private courier costs/notes. No live courier booking or webhook was added.
Manual geography remains available; no unverified district/upazila dataset was
made a blocking dependency.

Official documentation attempts used the pre-existing REFERENCES.md links for
Pathao and Steadfast; both failed at the configured proxy CONNECT boundary with
403. Current merchant endpoints/signing contracts remain unverified. Typed live
adapters deliberately throw disabled errors and perform no external I/O.

Actual latest R5C unit evidence: **72 passed, 0 failed/skipped** in the isolated
suite. A shipment-transition fixture originally supplied an incomplete snapshot
and received the correct 409; it now uses the persisted snapshot and retains its
separate 400 invalid-transition assertion. Earlier C typecheck exposed an expanded
productField return type; the helper now derives its return type from EditingProduct.

The final R5C browser-test creation/static/build/browser command was **not
executed**: automatic approval review could not complete because the account
usage limit was reached. This was a review-capacity failure, not a determination
that the action was unsafe. No retry through a different execution path was used.
The prior validation process handle is unavailable after resumption; its latest
72-test log is retained, but current C typecheck/lint/build completion is not
claimed without the missing command result. Browser acceptance for R5C is pending.

R5D, R5E and R5F have not started. The two consolidated adversarial review passes,
full final regression and final GitHub delivery remain incomplete. See
R5_CONTINUATION.md for exact recovery artifacts and next actions.


### R5C resumed after temporary approval-capacity failure

After the owner's instruction to continue, the same approval mechanism accepted
the validation command. No bypass or security setting change occurred. C
**typecheck, lint and production build passed**; its unit suite passed **72**.
Four focused merchant-zone/manual-shipment browser checks passed on desktop and
mobile (11.9s). The initial broad run exposed test cleanup attempting a legacy
rate-only restore: intentional server compatibility protection retained newly
configured restrictions. Cleanup now explicitly clears its temporary zones and
restores unlisted-destination defaults; no production settings were involved.
Native textarea/select assertions use actual accessible names. The corrected
broad delivery/inventory/storefront run is being recorded at package acceptance.

See R5_PROVIDERS.md for actual proxy failures, disabled capability matrix and
manual geography fallback. Shipment snapshots and settings use optimistic
conflict checks; costs/notes remain private in public tracking. Integer-money
bounds are enforced before insertion. No live courier webhook or booking exists.


### R5C package acceptance

The corrected broad run passed **32/32** delivery/inventory/storefront browser
checks on desktop/mobile (1.5 minutes). **72 unit/API tests**, typecheck, lint,
production build and whitespace checks passed. Actual merchant-zone and manual
shipment captures under /tmp/gram-r5-C were inspected. R5C is package-accepted
with explicitly disabled/unverified live-provider and licensed-geography
boundaries; R5D–F and consolidated final reviews remain outstanding.

### R5D — durable notifications and manual review

Additive migration 009 records transactionally deduplicated business events; the internal record is distinct from disabled email/SMS delivery. Checkout idempotency does not enqueue twice. Order transitions, manual shipment edits and low-stock crossings enqueue within their existing transactions. No provider is called by application routes. Owner/admin may run a bounded manual aging/stock sweep and internal-only worker; no scheduler or automatic COD expiry exists.

The worker contract uses leased claims, SKIP LOCKED, five attempts with exponential backoff only for **confirmed not sent**, and unknown-outcome quarantine after timeout, ambiguous result or expired lease. Tests inject local in-memory adapters; production activation is not implemented. Internal acknowledgment is idempotent and does not mutate delivery state. Recipient contact information is resolved only for injected test delivery and is absent from list/template responses. Role-scoped filters and microsecond keysets are bounded.

Validation: 79/79 unit/API tests, typecheck, lint and production build passed. Initial new tests used an incorrect updateOrder signature and audit table name; fixed fixtures against actual contracts. First browser run timed out on exact getByLabel for a native select whose wrapping label also contains option text; corrected to the actual combobox accessible role/name. Final browser outcome is recorded below after rerun.

R5D final browser verification: **2/2 passed (7.2s)**, desktop and Pixel 7 Chromium. Real disposable order event filtered to SMS/received, disabled zero-attempt status, idempotent acknowledgment, BN/EN actual-data template, internal-only worker and order detail navigation verified. Inspected the captured mobile notification center; tables remain horizontally scrollable within their region.

### R5E — bounded operations and reporting

Server keyset pagination replaces the fixed 500-order browser list and unbounded owned history. Lists project operational summaries only; full details load on explicit action. Customer lookup requires exact normalized contact, with all-history summaries and bounded history. Private notes are owner/admin only. Reporting uses SQL aggregates and repeatable-read consistency; order creation dates use Asia/Dhaka boundaries. Delivered revenue/cost exclude returns/cancellations/refund states, while COD current balances stay distinct. No cash refund/overhead amounts are inferred. New private per-product snapshots do not enter public order items; old missing breakdowns are counted.

CSV is bounded to 1,000 filtered rows, rejects overflow instead of truncating, uses poisha and UTC timestamps with Dhaka date filters, excludes contact PII and escapes formulas after leading whitespace/control characters. Invoice includes actual immutable lines, subtotal, shipping, customer destination and independent COD state. Consent analytics are SQL aggregates with bounded output; sessions are browser tabs, not unique people.

Focused tests: eight new cases passed, including 605 orders, null/tied microsecond cursors, combined filters/ownership, >1,000 export rejection, financial definitions and Dhaka boundary, private snapshots and actual SQL consent metrics. Initial typecheck found two implicit callback parameters; annotated them. Existing browser customer workflows now explicitly search normalized contact rather than silently rendering recent customers.

R5E accepted: 87/87 unit/API tests, typecheck/lint/build passed; 34 affected R4/storefront regressions passed and final two financial browser journeys passed (10.4s). Browser fixtures initially assumed wrong seeded cost/shipping values; fixed against actual immutable catalogue cost and actual 250/120 BDT subtotal/shipping. Second mobile case exposed prefilled textarea exact-label matching; added an explicit accessible name and actual textbox-role assertion. Print verification now asserts the actual product cell is visible under print media; old global CSS needed a scoped invoice-table override.

### Consolidated adversarial review — pass 1 (R5F)

Reviewed combined A–E business transitions, SQL/report privacy and async UI independently of package fixtures.

- **High:** payment refund may be recorded while order status remains delivered. The initial revenue/product breakdown predicates only excluded refunded order statuses, so payment-marked refunds could remain in sales. Corrected gross/delivered/cost/date/product predicates and customer delivered-value summaries; added a distinct delivered+refunded-payment test. Cash refund amounts remain unavailable, not guessed.
- **Medium:** an old notification template request could resolve after a language switch and restore the previous language. Added request-generation invalidation and a browser test that deliberately releases the old response after changing language.
- **Low:** account paging could retain an earlier request error after a successful refresh. Clear it when beginning the next owned fetch.

Local PostgreSQL 17.11: fresh/repeated migrations, legacy image/gallery/stock/default preservation, microsecond/null seek indexes, CMS stale-writer locking, two independent outbox SKIP LOCKED claims, competing reservation locks and repeatable-read Dhaka aggregate SQL passed in a network-disabled tmpfs container. Container cleanup completed. This is SQL/multi-connection evidence, not a claim that production Supabase or app pg.Pool was tested.

### Consolidated adversarial review — pass 2 (R5F)

Used different scenarios: older >500 order histories with null dates, payment refunds without return transitions, delayed language responses, existing customer notes, unknown shipping costs and malicious CSV prefixes.

- **Medium:** changing customer pages/search would discard an edited private note. Added explicit save/discard guard before record changes and a discard action; saved state updates after successful persistence. Drafts remain in memory and are not copied into browser storage. Leaving the tab follows the existing admin in-memory editor behavior.
- **Low:** numeric-looking product identifiers/names must not be converted by generic aggregate result parsing. Explicitly excluded identifier/text fields; counters/money alone use safe numeric conversion (corrected during package preparation).
- Confirmed unknown provider outcomes never automatically retry, acknowledgment does not claim delivery, production adapters are unreachable from HTTP worker actions, and manual shipping does not collect COD. No verified live webhook specification exists, so no webhook handler is exposed.

Affected tests and final integrated acceptance follow below; these reviews were self-reviews, not independent external approval.

R5F targeted browser correction: the six-width test found desktop Chromium's native date/filter controls overflowing the 320px Orders form. Replaced that form's flex sizing with a scoped auto-fitting grid and bounded label/control widths; no global overflow hiding. The deliberately delayed preview test first failed because invalidation was missing on the select's actual change handler; added it there and retained the failing scenario as a regression. Corrected integrated run: **8/8 passed (38.6s)** on desktop and mobile Chromium, including hub COD/track/reorder and every 320/360/390/768/1024/1440 width in both browser projects. Inspected actual narrow Orders, wide Reports and Bengali product captures. These checks supplement, not replace, final full regression.

### Final targeted boundary correction

A separately configured `America/New_York` database session reproduced a Dhaka date-window defect: adding SQL `interval '1 day'` crossed a DST boundary and counted two boundary orders instead of one. Replaced day-based timestamptz arithmetic with fixed 24-hour durations (Bangladesh has no DST). Analytics also needed an explicit timestamp-valued Dhaka midnight (`date_trunc` before AT TIME ZONE); an implicit date overload failed the outside-window session test. Eleven reporting tests then passed, including date pagination/report consistency and inside/outside consent-session boundaries under the alternate database timezone. PostgreSQL 17.11 independently passed the same explicit-midnight/fixed-duration assertions.

Customer status counts preserve actual delivered orders; delivered financial value alone excludes payment refunds. Tests distinguish those facts. Added a coherent browser merchant journey from confirmation/packing/manual cost through dispatch, failure, return, received quarantine, internal event acknowledgment, real-cost/no-revenue reporting and audit visibility. Its first run completed every business assertion but used an exact text locator for an audit label whose element also includes details; scoped the assertion to the actual audit panel. New note-guard tests also use a project-specific draft and a scoped alert because Next.js has its own route announcer. Superseded final runs were explicitly interrupted and cleaned up; they are not reported as passing full runs.

## Final R5 release audit — accepted

Final corrected code passed the complete sequence:

| Command / evidence | Actual result |
| --- | --- |
| npm test | 90/90 passed, zero failures, 12.224s |
| npm run typecheck | PASS |
| npm run lint | PASS |
| NEXT_TELEMETRY_DISABLED=1 npm run build | PASS |
| CHROMIUM_PATH=/usr/bin/chromium NEXT_TELEMETRY_DISABLED=1 npm run test:e2e | 84 passed, 6 intentional duplicate width/input-project skips, zero failures; 5.2m |
| node scripts/verify-r5-postgres.mjs | PostgreSQL 17.11 isolated SQL/multi-connection checks PASS |
| git diff --check | PASS |

Release logs: `/tmp/gram-r5-release-{unit,typecheck,lint,build,browser}.log` and `/tmp/gram-r5-final-postgres.log`. The six skips belong only to the retained R4 width matrix divided across desktop/mobile projects; every required width is exercised, and new R5 integration additionally exercises all six widths in both projects. New merchant return/quarantine, stale-language response, dirty-note save/discard, private snapshots, refunds and DST-session regressions passed. R3 images/galleries/CMS and R4 commerce/design/role regressions remain enabled and passed.

Inspected real 320px Orders, 1440px Reports and Bengali 390px product captures. R5 screenshots: `/tmp/gram-r5-{A,B,C,D,E,F}`; final R4 captures/resources remain `/tmp/gram-r4-audit`. Observed desktop home JS encoded transfer was 213,202 bytes with seven local font resources in the retained resource test; this is a local browser observation, not a Lighthouse score or complete application bundle measurement. No dependency additions or performance-score claims.

Diff inventory: 73 files, exactly matching R5_FILE_INVENTORY.md. No changes to hosting-preview, design-studies, dependency manifests, original requirements or original design specification. Targeted private-key/service-key pattern scan returned no changed-file matches. No production secrets, Supabase data, setup, migrations, messages, bookings, charges, merge or deploy were used.

No known unresolved critical/high in-scope defect remains after the self-reviews and targeted correction. External independent review is still required. Live providers, authoritative licensed geography, expense/refund accounting policy and all R6 production gates remain explicitly incomplete/disabled. GitHub branch/PR confirmation is reported separately after the feature push; this commit does not claim a merge, deployment or provider activation.

## Independent-review correction follow-up (2026-11-06)

The owner supplied an external correction checklist after the original R5 handoff.
Current corrections and revalidation supersede the original cost/optional-snapshot
contracts and final test counts above. See R5_REVIEW_CORRECTIONS.md. In particular,
shipping/shipment snapshots are mandatory, procurement cost is owner/admin-only,
checkout submission locking is scoped, and outbox completion requires current
unexpired lease authority. Local actual pg.Pool transactions are now exercised
by a separate guarded network-disabled container harness; hosted RLS/production
Supabase remain unverified and untouched.
