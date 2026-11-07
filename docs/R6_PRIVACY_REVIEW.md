# R6D — Privacy/Data Review and Non-Destructive Customer Requests

**Status:** PARTIAL. No real customer information was accessed, exported,
modified or erased. Source changes are on the development feature branch.

## Personal data inventory and flow boundaries

| Data | Storage/access | Exposure restriction |
| --- | --- | --- |
| Account name, email, password hash, saved addresses | `users`; `auth/me`, own account | Password hash never exposed; current database user ID binds all account writes |
| Hashed session tokens, MFA encrypted seeds and recovery hashes | `sessions`, `staff_mfa`, `mfa_challenges`, `mfa_recovery_codes` | Server-only; own session list exposes an opaque *hashed identifier* for revocation, not live cookie token |
| Checkout contact and delivery address, order history | `orders.customer`, private order records | Guest tracking requires private token; customers limited to their own `user_id` |
| Order costs, payment settlements, shipment details | `orders`, `products`, financial reports | Procurement costs for owner/admin only, never in public catalogue or own-account JSON export |
| Customer notes | `customer_notes` | Owner/admin access; never in customer data export without a separate approved policy |
| Consent-based analytics events | `events` | First-party reporting; consent refusal and withdrawal need independent browser/privacy validation |
| Privacy requests | `privacy_requests` | Customer own status; review queue available only to owner/admin |
| CSV exports | R5 reporting endpoints | Existing formula neutralization and financial field restrictions retained |

## Newly implemented (pending final current CI)

- `GET /api/account/privacy/export` returns a no-store, user-scoped
  portable JSON copy of account name/email/addresses, preferences and
  up to 1,000 linked orders; explicitly excludes password/session
  hashes, idempotency secrets, procurement cost and internal shipment
  metadata. It states if additional orders are not included. Export
  access has a bounded rate limit and a PII-minimized audit entry.
- `POST /api/account/privacy/request` records a non-destructive
  `delete_account` or `correct_data` request, unique per pending
  user/type. Duplicate requests return the existing request ID.
  No data is removed. Customers may view their own requests.
- `GET /api/admin/privacy/requests` lists at most 100 pending requests
  to owner/admin only. Staff with orders/inventory roles cannot
  read the review queue.
- A bilingual customer account panel supports local JSON download
  and review requests. This panel makes clear that account deletion
  is not automatic. Both Node API and desktop/mobile Playwright
  regressions are included in pending run 23.

## Unresolved legal/business decisions

- No retention or deletion period is approved. Suggested scope for
  merchant/legal review: order/tax records based on applicable Bangladesh
  obligations, analytics events with a minimal opt-in duration, and
  access/audit records for a documented security window. **These are
  proposals, not configured policy values or legal advice.**
- A real erasure/rectification workflow needs identity verification,
  legal-retention exceptions, backups/replicas, dependent order records,
  audit preservation, reviewed execution and appeal/recovery procedures.
  No actual erasure endpoint has been implemented.
- Review PII-safe structured logging, consent state across devices,
  actual data portability beyond 1,000 orders, deletion SLA and
  external courier/payment/messaging transfer agreements.
- A fresh independent adversarial privacy/code review is required.

The privacy request table intentionally prevents silent removal of an account
with pending review records. The merchant must approve an eventual
referentially safe deletion/redaction procedure before enabling it.

## Reversible first-party analytics preference (R6D follow-on)

The storefront footer now includes a Bengali/English opt-in preference control.
When the browser currently has `gram-consent=yes`, withdrawal immediately
sets `gram-consent=no`, clears the tab-scoped `gram-analytics` identifier,
and suppresses subsequent first-party `events` calls through the existing
event guard. Customers who declined may reopen the banner to change consent.
No analytics history is deleted from a backend; historical retention is an
unapproved merchant decision. A real browser regression verifies no future
pageview POST is emitted after withdrawal on both language routes.

This source addition is only proven once its own CI job has completed.

## Verified analytics consent browser gate — 2026-11-07

The Bengali/English withdrawal tests pass on source SHA `9f888d95` in
https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42271400061.
The previous failing Bengali consent test used a non-exact button name `না`
that also matched longer disabled stock labels. Commit `f5cf8564`
made the selector exact; it did **not** loosen the consent implementation.
These tests verify client-side suppression of *future* first-party analytics
after withdrawal. They do not constitute a legal consent or historical erasure
assessment; analytics retention and backend erasure remain owner decisions.

## Verified nested order item projection — 2026-11-07

A security second-pass found a potential disclosure in the private JSON
export: top-level SQL fields were explicitly selected, but each order's nested
`items` JSON was returned verbatim. Historic/imported order snapshots can
contain internal fields not present in the modern order constructor.
Commit `8c460042` now emits only customer-facing item properties:
`id`, `en`, `bn`, `weight`, `quantity`, `price`, `total`. A synthetic
regression asserts `cost`, `internal_memo`, `delivery_rules`, and other
nested metadata cannot leak. Unknown/untrusted item field types are omitted.

Verification: https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42273223002
— 138 Unit/API passed, full browser 112 passed with 6 established
viewport/project skips, offline PostgreSQL job passed. No customer data or
persistent database accessed. Retention, actual erasure and provider controls
still require approval.

## Continuation: nested projection and retention preview

Customer-facing order items and history now use explicit field projections in
account history and token-based guest tracking as well as portability exports.
Exports also project customer contact fields from the known checkout contract;
legacy/imported nested staff notes, procurement metadata and unknown objects
cannot be copied through a safe top-level SQL selection. Customer-provided
notes and legitimate contact/address/package/history fields remain available.
Stored records and reorder/financial snapshots are untouched.

New owner-only `GET /api/admin/privacy/retention-preview` reports aggregate
expired-session/rate-limit and proposed 90-day analytics counts. It has no
execution path or schedule; business, payment, inventory, audit, media,
credential and customer records are explicitly outside this proposed review.
No retention policy has been accepted and no cleanup/erasure was performed.

Future audit summaries avoid duplicating shipment bodies or inventory reasons
(the primary operational records retain them). Customer-note audit uses a
stable contact key rather than a raw phone number. This is pseudonymization,
not anonymization; predictable phone hashes can be guessed and remain private.
Existing audit history is not rewritten or erased.

Adversarial isolated fixtures prove contact/history/item metadata does not leak
through export, account or tracking; wrong tokens still fail; retention preview
is owner-only, no-store, aggregate-only and leaves expired fixtures intact.
Focused API/reporting/delivery: 21 pass. Full Node suite: 161 pass. Focused
real desktop/mobile privacy/reporting/shopping: 12 pass. No real data used.
