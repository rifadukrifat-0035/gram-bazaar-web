# R3D durable product galleries — implementation and migration safety

The gallery design was authorized for isolated development/testing and is now
implemented. This is not production migration approval or production readiness.

## Data model and compatibility

`migrations/004_product_gallery.sql` adds `products.gallery jsonb NOT NULL DEFAULT
'[]'` using `ADD COLUMN IF NOT EXISTS`. Initialization runs migrations in sorted
order; repeating initialization preserves existing rows and gallery values.
`products.image` remains the primary image. Old products have an empty gallery;
no media/product/order/inventory records are deleted or reconstructed.

Each of up to eight ordered entries contains `{url,alt_bn,alt_en}`. URLs are
bounded to 1000 characters, translated alt text to 3–250 trimmed characters.
Bengali alt text must contain Bengali script and English alt text Latin letters.
Public paths and credential-free HTTPS URLs use the existing safe reference
policy; local API URLs must be canonical `/api/media/<UUID>` references. Duplicate
references (including fragment-only variations) and the primary image are rejected.
The API cannot infer whether alt text accurately describes the real image; owner
review remains required. URL availability is established by browser preview.

`POST /api/admin/product` accepts optional `gallery`: omission preserves the stored
array; `[]` clears associations without deleting media. Owner/admin may submit it.
Inventory staff must omit the field; explicit submission is forbidden, and the
admin inventory form omits it. Existing price, reservation/stock and role checks
remain. Validation and effective-primary duplicate checks happen before writes
inside the product transaction. `GET /api/admin/products` and `/api/catalog`
include the array; old image-only clients continue working. A legacy client that
changes the primary to an existing secondary must first reconcile that duplicate
rather than silently clearing gallery associations.

## Owner and customer workflow

Products → Edit → Additional product images. Select uploaded images from the
Media Library or enter approved public/HTTPS references, preview them, provide
both alt texts, and use native Move up/Move down controls. Remove only an
association. Save product explicitly; reopen/reload to verify the saved order.
The primary remains in the existing R3A editor. Product cards remain primary-only.

Product details initially display the primary and show only real additional
entries. Native thumbnail buttons expose selected state and work with keyboard,
touch and visible focus. The selected image has localized alt/status text,
conservative provenance, loading/error feedback and the existing zoom interaction.
Stable framing, wrapping thumbnails, reduced-motion compatibility and single-image
fallback preserve Concept A. No fabricated gallery or browser-only persistence.

## Validation and remaining production gate

See PROGRESS.md for actual focused and final integrated results. Migration,
validation, authorization, omission/clear semantics, save/order/reload, bilingual
selection, image failures and mobile framing are tested with disposable PGlite.
No native PostgreSQL server executable is installed, but the managed Docker
runtime allowed isolated PostgreSQL 17.11 verification. The reproducible
`node scripts/verify-r3-postgres.mjs` checks passed for fresh/repeated migrations,
legacy image/stock/reservation/gallery preservation, metadata/keyset expressions
and two-session CMS row locking. Its container had no network access and was
removed. No real Supabase/PostgreSQL database was accessed. Application pg.Pool,
hosted roles/RLS and production-version/load validation remain separate gates;
production migration/deployment approval is not claimed.

## Deployment and non-destructive rollback

1. Obtain separate review/approval for production and back up the database/media.
2. Test the migrations and rollback code compatibility on disposable PostgreSQL
   matching production. Verify row counts, primary references and stored gallery.
3. Apply the additive migration before deploying code selecting the new column.
4. Deploy the reviewed app, verify existing single-image products and new galleries.
5. To roll back, deploy the older application first. It still uses `image` and
   ignores the additive column. **Retain gallery data and the column**; never
   automatically drop it or delete media. Export and obtain separate approval
   before any later destructive cleanup.

R4's full premium design and R5/R6's advanced commerce, integrations, production
security, PostgreSQL validation, performance, SEO, CI/CD and final documentation
remain required.
