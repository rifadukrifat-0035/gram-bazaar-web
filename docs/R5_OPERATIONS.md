# R5 operations and API contracts

These are development changes; no production migration, provider activation or deployment was performed.

| Route | Access | Behavior / limits |
| --- | --- | --- |
| GET account | Own authenticated account | Legacy user/orders shape plus nextCursor; 25 default, 100 max; before cursor scoped to account/filters. No private costs, recipient token or staff shipment notes. |
| GET admin/orders | Owner/admin/orders | Legacy callers get bounded summary array; versioned=1 returns items/nextCursor. limit 1–100, default25; before seeks chronology with microseconds, ties and null legacy dates. |
| GET admin/order?id | Owner/admin/orders | One operational full detail + most recent50 manual shipment events; no request key or private tracking token/hash. |
| GET admin/reports | Owner/admin | SQL financial totals, 90 latest date groups, top100 product/category combinations; limits disclosed. No customer contact fields. |
| GET admin/orders/export | Owner/admin | Same filters; at most1000 rows, overflow rejected. UTF8 CSV: financial amounts integer poisha, UTC timestamps and Asia/Dhaka date filters. No names, phones or addresses. Rate limited. |
| GET admin/customers?phone | Owner/admin | Exact normalized Bangladesh contact only, all-order status summary, private note and paged operational summaries. Without phone returns empty legacy array; no bulk customer disclosure. |
| POST admin/customers | Owner/admin | Normalized phone + private note <=1500; audit records contact key, not note content. |
| GET admin/notifications | Role scoped | limit1–50, status/channel/kind filters, scoped before cursor; inventory only low_stock, orders excludes low_stock, owner/admin all. No recipient payload. |
| GET admin/notifications/preview | Role scoped | id + locale bn/en; actual-data template, no contact/address/tracking secret. Never sends. |
| POST admin/notifications/acknowledge | Role scoped | idempotent internal acknowledgment only, audited once. |
| POST admin/notifications/sweep | Owner/admin | days1–365, limit1–100; bounded daily-deduplicated aging and low-stock review; never expires orders. |
| POST admin/notifications/process | Owner/admin | limit1–50; internal-only processing with no provider adapter. Never sends or fabricates confirmation. |
| POST admin/notifications/retry | Owner/admin | Explicit disabled response; no external row activated. |

Order/report/export filters: search (bounded literal substring of reference/customer name/contact), status, payment, method, courier exact string, from/to ISO calendar dates. Dates filter creation timestamps, include from midnight and exclude midnight after to in Asia/Dhaka, using explicit timestamp conversion and fixed 24-hour durations independent of the database session timezone. Search is parameterized; wildcard input is literal. A cursor from different filters/account is rejected. Lists can change as real orders change; they are not an immutable historical export snapshot. Export is a single bounded query; multi-section financial reports use a repeatable-read snapshot.

Financial definitions: gross product sales = recorded product subtotal excluding cancelled/returned/refunded order states and refunded payment states, still including undelivered active orders; delivered product revenue/cost/charged shipping = delivered only, excluding payment-marked refunds. Pending COD excludes cancelled/returned/refunded orders. Collected and settled are distinct current payment balances, not added twice. Returned/refund-marked counts are state information. Cash refunds, overhead and tax are not an approved ledger, so their money values are unavailable. Recorded shipping cost includes only explicitly `costRecorded:true` values in selected orders, including costs on returns; unknown legacy values are counted. Margin is delivered product revenue minus snapshotted aggregate product cost, before shipping/overhead/tax; never audited profit. Product/category breakdown uses new private immutable snapshots only and shows missing legacy count.

Owner workflow: Inventory adjustments require reasons and quarantine inspection before resale; aging orders require manual review. Notifications acknowledgment means reviewed, not delivered. Courier booking remains manual; COD collection/settlement requires authorized explicit payment action and eligible order state. Save private notes before leaving the customer record. Invoice shows actual line/subtotal/shipping/payment information, with no assertion that pending COD was collected.

Provider boundaries: no live email/SMS, webhook, scheduler, courier booking or online payment route activated. Future providers require verified specifications, credentials delivered outside chat, policy/consent decisions, reconciliation and idempotency review. Unknown notification outcomes must not be blindly retried.

## R6 / independent review entry points

Review cart account switching/debounce fences; product-row lock ordering and inventory return caps; claim leases, expired/unknown outcomes and provider idempotency; public/private projections; independent refund/payment states and exact report definitions. Run the disposable tests before approving deployment. Native PostgreSQL SQL checks do not certify hosted application pg.Pool, Supabase RLS roles or operational production permissions.

Before any separately authorized production change: approve backup/restore and migration/index lock plan, verify maintained identity/session recovery/MFA/staff provisioning, validate hosted RLS using actual restricted roles, confirm privacy/retention/consent requirements, obtain current official courier/email/SMS contracts and signing specifications, design unknown-outcome reconciliation, approve preorder/expiry/refund policies, verify costs/refund ledger needs, configure CI/security scans/observability, and perform real-device/multi-browser accessibility. No GA4, scheduler, webhook, provider sending or deployment is enabled by this task.
