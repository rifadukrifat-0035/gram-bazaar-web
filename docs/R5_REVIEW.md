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
