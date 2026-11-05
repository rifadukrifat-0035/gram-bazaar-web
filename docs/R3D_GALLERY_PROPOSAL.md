# R3D proposal — durable product galleries (approval required)

Status: **INCOMPLETE / NOT IMPLEMENTED**. R3B media reuse and R3C CMS editing
are implemented separately. No gallery migration or product contract change was
made. The original multi-image gallery requirement remains in scope.

## Why R3C cannot safely persist galleries with today's contracts

`products.image` is one text reference. `productSchema`, `POST /api/admin/product`,
`GET /api/admin/products`, `GET /api/catalog` and both frontend Product types expose
one image. `media` rows represent uploads, not product-to-media associations.
There is no durable ordered relation for additional images. Encoding JSON inside
`image`, abusing `settings.content`, reusing unrelated columns, or keeping only
browser state would break meaning or durability. Those workarounds were rejected.

## Minimal additive design for approval

- Add nullable/default-empty `products.gallery jsonb NOT NULL DEFAULT '[]'` in a
  new migration (proposed `migrations/004_product_gallery.sql`, not created).
  Keep `products.image` authoritative for the primary image and old clients.
- Define a bounded ordered array (proposed maximum 8 additional entries):
  `{url:string, alt_bn:string, alt_en:string}`. URLs use the existing public/HTTPS
  image policy and `/api/media/<id>` references; no new storage provider. Limit
  text lengths and duplicates. Array order is thumbnail order. Do not infer
  provenance from alt text or treat upload status as authentic merchandise.
- Extend `POST /api/admin/product` with optional `gallery`. **Omission preserves
  the existing gallery**, while an explicit empty array removes only associations,
  never media blobs. Keep all stock, price, role and audit invariants. Confirm
  whether inventory staff can edit gallery associations; recommend owner/admin
  only, without restricting unrelated existing inventory edits.
- Extend admin/public product responses with `gallery`, retaining `image` and
  all other fields. All existing products return `[]`; old clients can ignore it.
- Admin uses the existing MediaLibrary and preview controls to select/reorder
  additional references and enter translated alt text. Saves are explicit and
  transactional. Product details keep a primary image plus native thumbnail
  buttons, selected state, per-image provenance, loading/error feedback, stable
  responsive framing, and a single-image fallback. No gallery is fabricated.

## Precise implementation boundaries

Proposed changes: `migrations/004_product_gallery.sql`, `lib/domain.ts`
(`productSchema` optional gallery), `lib/api/handlers.ts` (product persistence,
permissions and audit), `lib/catalog.ts` (public projection),
`components/admin-data.ts` and `components/types/storefront.ts` (Product types),
`components/Admin.tsx` / a focused gallery editor in `components/admin/`,
`components/Product.tsx`, a focused gallery component, and scoped
`app/globals.css` selectors. Reuse `lib/product-image.ts`,
`components/admin/MediaLibrary.tsx` and image preview logic. Product cards remain
single-primary-image surfaces. No cart/order/payment contract changes.

Tests: additive migration with old rows, omitted-gallery preservation, explicit
clear without deletion, validation bounds/URL policy, owner/admin and inventory
role matrix, no inventory change from gallery-only edits, save/reload, ordered
selection, unavailable/broken media, localized alt/provenance, keyboard and
320/360/390px layouts, single-image compatibility, complete commerce regressions.

## Migration, rollback and owner decisions

Back up the product table before migration. Add an empty array for every row;
there is no destructive rewrite or duplicate upload. Deploy migration before code
which reads the column. Verify both PostgreSQL and PGlite and test against the
supported PostgreSQL version before production use.

Rollback the UI/API code first: old code ignores the additive column and still
uses `image`. **Retain gallery data and the column** during rollback. Export and
obtain separate approval before any future column drop; do not automatically
remove gallery references or media. Review array limits, translated alt-text
requirements, inventory-staff rights, and migration/rollback approval before R3D.

R4 remains the premium Concept A experience. R5/R6 still cover advanced commerce,
integrations, production security, PostgreSQL/concurrency, performance, SEO,
CI/CD, deployment and complete README documentation; none is reduced by this
bounded R3 package.
