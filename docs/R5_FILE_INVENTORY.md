# R5 changed file inventory

Compared with verified R4 base `bfb11a3993ba7cfd05f31e7e59e249a3339cc4e8`, including independent-review corrections.
No dependency, hosting-preview, design-studies, production secret or original specification changes.

| File | Purpose |
| --- | --- |
| `app/editorial.css` | Scoped operational styling, narrow filters and invoice print visibility |
| `components/Account.tsx` | Owned history pagination, addresses and reorder |
| `components/Admin.tsx` | Integrated bounded operations and explicit detail loading |
| `components/Checkout.tsx` | Cart review, saved-address edits and authoritative quote feedback |
| `components/Product.tsx` | Current purchase/delivery configuration and related/recent products |
| `components/Storefront.tsx` | Cart hook integration, discovery and account guards |
| `components/Tracking.tsx` | Truthful manual shipment status and private-token workflow |
| `components/admin-data.ts` | New staff tabs, projections and CSV compatibility hardening |
| `components/admin/CustomerDirectory.tsx` | Functional CustomerDirectory admin workflow |
| `components/admin/InventoryConsole.tsx` | Functional InventoryConsole admin workflow |
| `components/admin/Invoice.tsx` | Functional Invoice admin workflow |
| `components/admin/NotificationCenter.tsx` | Functional NotificationCenter admin workflow |
| `components/admin/OrderBrowser.tsx` | Functional OrderBrowser admin workflow |
| `components/admin/OverviewSection.tsx` | Functional OverviewSection admin workflow |
| `components/admin/Reports.tsx` | Functional Reports admin workflow |
| `components/admin/ShipmentEditor.tsx` | Functional ShipmentEditor admin workflow |
| `components/admin/ShippingSettingsForm.tsx` | Functional ShippingSettingsForm admin workflow |
| `components/client.ts` | Safe auth invalidation without stored credentials |
| `components/shopping/CartReview.tsx` | Bounded customer CartReview workflow |
| `components/shopping/RecentlyViewed.tsx` | Bounded customer RecentlyViewed workflow |
| `components/shopping/useShoppingCart.ts` | Bounded customer useShoppingCart workflow |
| `components/storefront-types.ts` | Backward-compatible public shopping types |
| `components/storefront/ProductCard.tsx` | Configured quick add and accurate availability badges |
| `components/types/storefront.ts` | Backward-compatible public shopping types |
| `docs/ARCHITECTURE.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/PROGRESS.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_ACCEPTANCE_MATRIX.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_CONTINUATION.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_FILE_INVENTORY.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_MIGRATIONS.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_OPERATIONS.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_PROVIDERS.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_REVIEW.md` | Implementation, evidence, requirements or handoff documentation |
| `docs/R5_REVIEW_CORRECTIONS.md` | Independent-review defects, contracts, measurements and revalidation |
| `lib/api/handlers.ts` | Authorized additive/compatible R5 route integration |
| `lib/api/request.ts` | Conflict responses with existing request protections |
| `lib/audit.ts` | Shared existing audit helper |
| `lib/cart-domain.ts` | Bounded deterministic merge and reconciliation messages |
| `lib/cart.ts` | Owned revisioned storage and current-catalogue reorder |
| `lib/catalog.ts` | Public quantity/delivery fields; no private costs |
| `lib/couriers.ts` | Disabled typed provider capability boundaries |
| `lib/domain.ts` | Compatible checkout/product validation and shared quotes |
| `lib/inventory.ts` | Audited idempotent adjustments, quarantine and aging |
| `lib/keyset.ts` | Strict scoped chronological microsecond cursors |
| `lib/locale.ts` | Bilingual reconciliation errors |
| `lib/notification-domain.ts` | Bengali/English transactional labels/templates |
| `lib/orders.ts` | Quantity/delivery enforcement, cart fence and event/cost snapshots |
| `lib/outbox.ts` | Durable deduplicated events, scoped review and bounded worker |
| `lib/purchase-rules.ts` | Shared min/max/step and availability rules |
| `lib/reporting.ts` | Bounded order/customer queries, exact finance, CSV and SQL traffic |
| `lib/shipments.ts` | Manual history, optimistic save and private/public projections |
| `lib/shipping-rules.ts` | Shared merchant zones, quotes and product restrictions |
| `migrations/006_cart_revision.sql` | Additive repeatable migration; details in R5_MIGRATIONS.md |
| `migrations/007_inventory_rules.sql` | Additive repeatable migration; details in R5_MIGRATIONS.md |
| `migrations/008_delivery_workflows.sql` | Additive repeatable migration; details in R5_MIGRATIONS.md |
| `migrations/009_notification_outbox.sql` | Additive repeatable migration; details in R5_MIGRATIONS.md |
| `migrations/010_operations_reporting.sql` | Additive repeatable migration; details in R5_MIGRATIONS.md |
| `scripts/setup.ts` | Additional E2E-only isolated staff identities; no production setup run |
| `scripts/verify-r5-postgres.mjs` | Own disposable network-disabled PostgreSQL SQL/concurrency check |
| `scripts/verify-r5-review-postgres.mjs` | Owned network-disabled native application PostgreSQL container harness |
| `scripts/verify-r5-review-postgres.ts` | Actual pg.Pool/API optimistic concurrency, checkout/cart/outbox invariants |
| `tests/admin-data.test.ts` | Retained role/gallery compatibility regression |
| `tests/e2e/r4-design.spec.ts` | Retained regression assertions adapted to actual new controls |
| `tests/e2e/r5-delivery.spec.ts` | Real disposable-server R5 browser acceptance |
| `tests/e2e/r5-integration.spec.ts` | Real disposable-server R5 browser acceptance |
| `tests/e2e/r5-inventory.spec.ts` | Real disposable-server R5 browser acceptance |
| `tests/e2e/r5-notifications.spec.ts` | Real disposable-server R5 browser acceptance |
| `tests/e2e/r5-reporting.spec.ts` | Real disposable-server R5 browser acceptance |
| `tests/e2e/r5-review.spec.ts` | Two authorized browser sessions, preserved drafts/reconciliation and inventory cost privacy |
| `tests/e2e/r5-shopping.spec.ts` | Real disposable-server R5 browser acceptance |
| `tests/e2e/storefront.spec.ts` | Retained regression assertions adapted to actual new controls |
| `tests/gallery.test.ts` | Retained role/gallery compatibility regression |
| `tests/r5-delivery.test.ts` | Disposable PGlite unit/API and concurrency regression |
| `tests/r5-inventory.test.ts` | Disposable PGlite unit/API and concurrency regression |
| `tests/r5-notifications.test.ts` | Disposable PGlite unit/API and concurrency regression |
| `tests/r5-reporting.test.ts` | Disposable PGlite unit/API and concurrency regression |
| `tests/r5-review.test.ts` | Disposable PGlite independent-review privacy, snapshot and worker regressions |
| `tests/r5-shopping.test.ts` | Disposable PGlite unit/API and concurrency regression |
