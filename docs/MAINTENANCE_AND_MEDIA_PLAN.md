# Maintenance, Media, Creative UI, and README Plan

## R3F chronological media pagination (current)

The library now displays newest uploads first with deterministic ID tie-breaking.
Legacy NULL dates sort last. The internal before cursor is opaque, versioned
base64url JSON containing the complete timestamp and ID; raw-ID cursors are now
rejected with 400, so refresh old open pickers. Limits remain 1–48/default 12.
Cursor parsing is bounded/strict and queries use parameters. No blob responses,
offset paging or full-collection application loading were added.

`lib/media-cursor.ts` preserves six timestamp fractional digits. SQL emits UTC
cursor text directly; using JS Date would truncate microseconds and skip rows at
page boundaries. SQL order/seeks use `(COALESCE(created_at,'-infinity'),id)` DESC,
equivalent to created_at DESC NULLS LAST, id DESC. Migration 005 adds a matching
composite expression index without rewriting media data. Previous/next UI history,
copy/select/retry/empty/thumbnail behavior remains intact. New uploads preceding
the current cursor appear when reopening/restarting from page 1.

PGlite tests cover chronology, equal timestamps, microseconds, nulls, page bounds,
malformed cursors and index capability (with seqscan disabled solely to verify
that the indexed path exists, not to claim production planner/performance results).
`node scripts/verify-r3-postgres.mjs` also passed on isolated PostgreSQL 17.11:
fresh/repeated migrations, legacy data preservation, chronology/metadata/keysets,
index capability and two-session CMS row-lock/snapshot semantics. Its temporary
network-disabled container was removed. No real database or production credentials
were used. The application's pg.Pool path, hosted permissions/RLS, production
volume/performance and target-version deployment still need validation/approval.

Final integration also verifies upload/preview → newest-library primary reuse →
additional gallery selection/order/translated alt text → explicit save/reload →
Bengali/English selection → guided CMS image reuse/save/render → stale-save 409.
An executable guard test proves remote URLs and unsafe directories are rejected
before the isolated E2E database opens. Normal production authentication, limits
and test assertions were not weakened.

Deploy migration 004 and 005 before the application. Back up data/media and test
on disposable PostgreSQL matching the production version/permissions first.
The portable non-concurrent index build may block writes on a large media table;
review duration and schedule a maintenance window. Roll back the matched app
client/server first, retaining gallery data, columns, media and the index. Older
content clients cannot save against the new server without expectedContent;
rolling back to old server behavior also removes optimistic concurrency, so
review that tradeoff explicitly. Never automatically drop gallery data or media.

## R3E CMS concurrency (current)

All `POST /api/admin/settings` writes with `key: "content"` now require
`expectedContent`, the complete last-loaded/last-saved server snapshot. Owner/admin
authorization and URL validation remain server-side. The existing transaction
locks the settings row and compares JSONB semantically (key order independent).
Stale snapshots receive HTTP 409 without a write or audit mutation. Missing
snapshots receive 400; no legacy content write path can bypass enforcement.
Shipping settings retain their existing contract. No revision column is needed.

The CMS form submits its saved snapshot, not a freshly fetched override. Conflict
feedback preserves the local draft and disables repeated stale saves. Reload
requires a second explicit discard confirmation; cancel keeps the draft. Confirmed
reload fetches current content, disables inputs during the fetch, then allows the
owner to reapply/reconcile edits and save with the new snapshot. No silent merge
or force-save is provided. Normal edits made during a save remain unsaved locally.
All known application and test callers were updated; old deployed content clients
must reload the new frontend before saving. Expect snapshot payloads to share the
existing request-size bound; no unlimited body support was added.

## R3D gallery update (current)

Durable galleries are now implemented under the explicit R3D authorization.
Products retain a primary `image` and up to eight ordered `gallery` entries.
Owner/admin users can select existing media or public/HTTPS references, preview,
enter both alt texts, reorder/remove associations and explicitly Save product.
Inventory requests omit gallery; server rejects attempts to supply it. Legacy
updates without gallery preserve it. Product details support real thumbnails,
localized alt/provenance, keyboard/touch selection, failure feedback and single
image fallback. No media is deleted. The earlier deferral in the R3C history
below is superseded. Migration 004 is additive/repeatable and tested on PGlite;
PostgreSQL/production validation remains pending. See R3D_GALLERY_PROPOSAL.md.

## R3C guided CMS imagery (current)

Settings → Storefront content & translations now has dedicated Hero image,
Mango collection image and Story image sections for `hero_image`, `mango_image`
and `story_image`. Each reuses the R3A preview/upload controller and R3B library:
edit a public/HTTPS reference, upload PNG/JPEG/WebP, or choose existing media,
then inspect decoded preview feedback and explicitly **Save website content**.
The form displays unsaved status, blocks saves during uploads, preserves drafts
after failed saves, and retains edits made during an in-flight save. References
are never replaced by demo imagery merely because loading fails. Empty/missing
legacy settings retain the existing storefront fallback behavior.

`ContentSettingsForm` owns a complete copied draft of the existing JSON record,
including unknown content keys. All non-image fields stay editable. Saving sends
the full record through the existing settings contract; selecting/uploading alone
never persists it. Reload obtains the saved record. Existing announcement, hero
copy, translations, contact and footer keys are not dropped by the UI. Concurrent
editors still use the existing last-writer-wins whole-record contract; optimistic
concurrency is not implemented.

Shared `lib/content-images.ts` validates newly changed image keys in both the UI
and settings handler. The server reads the prior content under the existing
transaction/row lock, rejects unsafe changed references with 400, and writes no
partial data on rejection. Unchanged legacy references remain valid for unrelated
text edits. No server fetch or image proxy is introduced. HTTPS URL previews run
in the browser with no referrer. Syntax checks cannot guarantee that a URL serves
a safe/available raster; the browser reports loading failures. Owner/admin roles
remain required. The public storefront now reuses R3A conservative bilingual
labels for hero and collection imagery too.

**Durable multi-image galleries: INCOMPLETE.** The current product schema/API has
one image reference. A durable ordered gallery requires explicit approval for an
additive storage/API change. See [R3D gallery proposal](R3D_GALLERY_PROPOSAL.md)
for fields, API behavior, affected files, migration/rollback, role decisions and
acceptance tests. Nothing is encoded in unrelated CMS keys or browser-only state.
No migrations were executed or added in R3B/R3C.

Remaining media concerns: database base64 growth, full decoding/re-encoding,
responsive delivery/optimization, URL availability and production privacy policy,
PostgreSQL integration/performance at scale, concurrent CMS edits, and owner
approval of real imagery. No deletions, reference lifecycle, storage provider,
or paid service was introduced. The original feature vision remains unchanged.

## R3B implementation (current)

`GET /api/admin/media?limit=12&before=<last-id>` is an additive metadata-only
endpoint. Owner/admin roles only; anonymous, customer, inventory and orders-only
roles receive 403. Limits are 1–48 (default 12), invalid values receive 400.
The response is `{items:[{id,mime,created_at,size_bytes,url}],nextCursor}`.
`nextCursor` is null at the end. SQL uses the existing media primary key for
stable descending-ID keyset pagination, not offset/count or chronological
ordering. A query returns at most limit+1 rows. Date and byte count are displayed;
base64 is never transferred to the listing client. Byte counts are derived in SQL
from the stored base64 alphabet before padding, including tolerated whitespace.
No schema/index changes were made. Media URLs, POST uploads and public serving
remain compatible. Uploads retain the 2,000,000-byte raster/signature limit.

Owner workflow: Products → Edit (or Add product) → Choose from media library.
The inline, keyboard-accessible picker displays thumbnails, MIME/date/bytes,
copyable URL fields, copy/select buttons and previous/next pages. Copy failures
leave a selectable URL; thumbnail, empty, loading and listing errors have text
feedback and failed lists can be retried. Choosing an image closes the picker,
returns focus to its button and updates only the draft preview. **Save product**
is still required; reopening/reloading shows the saved reference. The picker is
hidden for non-owner/admin users; the server independently enforces permissions.
No media is deleted or replaced. A URL alone does not establish authenticity.

Module ownership: `lib/media-list.ts` owns bounded metadata queries;
`components/admin/MediaLibrary.tsx` owns picker pagination and transient feedback;
`ProductImageEditor` retains draft-reference/upload/preview behavior. The parent
admin product form owns persistence. The historical R0 findings below describe
the starting point, not the updated R3B workflow.

## R0 scope

This document separates what the current root application can do today from
safe improvements and future design work. It does not replace the current
media system, add dependencies, change schemas, or alter any existing CMS
reference. Concept A — Rajshahi Harvest Editorial — remains the visual
reference.

## 1. Current image-management capabilities

### Verified workflow

#### Product image

1. An owner/admin opens the product editor in `components/Admin.tsx`.
2. The editor accepts an image path or HTTPS URL.
3. The file input accepts PNG, JPEG, or WebP. The browser checks the 2 MB
   limit before upload.
4. `POST /api/admin/media` checks the binary signature, rejects SVG/HTML and
   stores the base64 data in the existing `media` table.
5. The endpoint returns `/api/media/<id>`.
6. The editor places that URL in the product image field; the owner must save
   the product to persist the reference.
7. `GET /api/media/<id>` serves the stored bytes with the stored MIME type,
   `nosniff`, a restrictive CSP, and a one-day cache header.

Evidence: `components/Admin.tsx` image editor, `lib/api/handlers.ts` media
branches, `migrations/001_initial.sql` `media` table, `tests/core.test.ts`
media round-trip test.

#### Homepage/CMS image

The Admin Settings form edits the JSON `content` setting. Existing keys
include `hero_image`, `mango_image`, and `story_image`. The storefront reads
these values directly and only uses a fallback when a value is absent. A
configured `/liquid.svg` is therefore preserved; it is not automatically
replaced by `/liquid-demo.webp`.

The current owner workflow for `/liquid-demo.webp` is:

1. Sign in at `/admin`.
2. Open **Settings** → **Storefront content & translations**.
3. Find `story_image`.
4. Enter `/liquid-demo.webp`.
5. Save **website content**.

This is a documented path selection, not a database mutation performed by
code. The same field can contain an approved `/api/media/<id>` URL or an
approved HTTPS URL, subject to the current content-setting string validation.

### Current strengths

- No new storage provider or paid service is required.
- Uploads are restricted to raster formats and checked by signature, not only
  filename.
- The product image field is editable without source changes.
- CMS references are preserved exactly, including existing SVG/demo
  references.
- Product and homepage surfaces visibly distinguish known demo imagery in the
  current Concept A implementation.
- Image upload and serving are covered by an API-level test.

### Current gaps and observed defects

| Gap | Evidence | Impact | Priority |
| --- | --- | --- | --- |
| No media library/list/search/delete UI | Only upload and returned URL exist in `Admin.tsx`/handlers | Owner must retain URLs or re-upload; orphaned media cannot be managed | P2 |
| No image preview before save in the product editor | Upload changes the URL field but does not render a preview beside it | Owner cannot confirm crop/source before saving | P1 |
| Homepage image settings are textareas, not a guided picker | Settings form iterates arbitrary content keys | Easy to mistype paths; no preview or dimension/error feedback | P1 |
| Product detail always says “Demo image. Actual merchandise may differ.” | `components/Product.tsx` static note | Merchant photographs are described inaccurately | P1 |
| Product-card label treats non-`/api/media/` paths as demo | `components/Storefront.tsx` card label | Approved HTTPS or public merchant assets can be misclassified | P1 |
| No provenance field | `products.image` is only a string | Code cannot reliably know whether a URL is demo, merchant, or unverified | P2 |
| No responsive image metadata/optimization policy | Plain `<img>` elements and database URLs | Performance and layout stability remain unverified | P2 |
| Media is stored as base64 in the database | `media.data` and `001_initial.sql` | Database growth, backup cost, and delivery efficiency may degrade | P2 |
| No replacement/deletion audit lifecycle | Upload is append-only; product references are not tracked | Old media remains after replacement | P3 |
| CMS fields have no image-specific validation | Content settings use a generic string record | Broken URLs are discoverable only in the storefront | P2 |

These are maintenance findings. They do not justify introducing Supabase
Storage, a CDN, a new media provider, or a migration during R0.

## 2. Low-risk stabilization plan

### Phase M1 — owner clarity, no schema change

- Add field help text in the existing Settings form explaining accepted
  values: existing public path, `/api/media/<id>`, or approved HTTPS URL.
- Add an in-form preview for image fields using the current value, with a
  visible load-error state and no automatic replacement.
- Add the same preview to the product editor after upload or URL entry.
- Replace static image wording with a small provenance helper that recognizes
  known demo assets and `/api/media/` uploads, while using neutral wording for
  unknown URLs. Never claim an unknown image is authentic merchandise.
- Keep all current keys and references backwards-compatible.

Tests: settings round-trip, product save round-trip, demo-vs-merchant label
matrix, broken-image preview, Bengali/English browser assertions.

### Phase M2 — existing-table media management

- Add a minimal owner/admin media list using the existing `media` table:
  ID, MIME, size, created time, copy URL, and preview.
- Add reference-aware “replace” guidance rather than deleting blindly.
- If deletion is approved, require an explicit reference check and audit
  entry; do not delete a media row still referenced by a product or content
  setting.
- Keep upload constraints and response URLs unchanged.

Tests: role permissions, upload/list/reference behavior, no accidental
deletion, audit record, existing media URL compatibility.

### Phase M3 — performance hardening, still no provider replacement

- Measure actual image sizes and browser cache behavior.
- Consider server-side decode/re-encode or a bounded image processing step
  only after a dependency and operational review.
- Add responsive dimensions/aspect-ratio metadata only if the existing
  product/CMS contract can remain compatible.
- Establish backup/restore and database growth monitoring for base64 media.

Approval required before any schema or dependency change.

## 3. Demo-versus-merchant labeling policy

The application must use these conservative rules:

1. Known seeded `*-demo.webp` and original placeholder SVG assets may be
   labeled **Demo image** or **Demo illustration**.
2. A verified uploaded image served through `/api/media/` may be labeled
   **Uploaded image** until the owner explicitly marks it as approved
   merchandise photography.
3. An approved HTTPS or public path with no provenance metadata should use
   neutral **Content image** wording; it must not be called authentic,
   original, or a product photograph.
4. Alt text should describe the visible subject and provenance only when
   known. It should not assert harvest origin, authenticity, packaging, or
   photographic status without owner confirmation.
5. Existing CMS references are data, not fallback candidates. The current
   setting wins over a fallback.

## 4. Future premium UI and animation backlog

Concept A already establishes the approved editorial direction: warm canvas,
forest green, jaggery brown, restrained amber, serif display typography,
split hero, trust strip, collection cards, story section, FAQ, drawer/cart
feedback, and demo-image disclosure. Future work should deepen that system
without changing commerce semantics.

### Creative backlog

| Priority | Improvement | Safe design intent | Required guardrails |
| --- | --- | --- | --- |
| P1 | Premium editorial hero | Stronger hierarchy, seasonal image composition, owner-controlled art direction | Preserve CTA, bilingual copy, demo disclosure and fast first render |
| P1 | Collection/category layouts | Distinct seasonal narratives and product grouping | Availability remains server/data-driven; no invented urgency |
| P1 | Loading, empty, error, success states | Make every async transition understandable | Text alternatives, retry paths, no success-shaped fallback |
| P2 | Scroll-triggered reveals | Reveal sections as orientation cues, not delayed content | IntersectionObserver/CSS first, reduced-motion path, no hidden essential content |
| P2 | Product image transitions | Gentle hover/focus/selection transitions and stable framing | Preserve alt text, keyboard focus, aspect ratio, touch behavior |
| P2 | Product galleries | Multiple owner-approved views and thumbnails | Requires data contract decision; do not imply images that do not exist |
| P2 | Mobile navigation/touch | Focus trapping, swipe/drawer polish, 44px targets | Test 320/360/390px and keyboard escape/focus return |
| P2 | Responsive typography | Better Bengali/English rhythm across widths | Real Bengali copy, no clipping, stable layout |
| P3 | Page-to-page consistency | Shared header, footer, status, motion and content primitives | Extract components only after route contract tests |
| P3 | Admin visual refinement | Clear role-specific workspaces, previews, filters and audit cues | No permission changes through UI styling |

### Accessibility and motion requirements

- Respect `prefers-reduced-motion`; do not hide content behind animation.
- Preserve visible `:focus-visible`, semantic buttons/links, keyboard dialog
  escape/focus return, and meaningful labels.
- Do not use color as the only availability/status signal.
- Ensure Bengali line height, contrast, zoom, and long-label behavior are
  tested with actual translations.
- Test image failures, slow loading, empty catalogue, unavailable product,
  failed checkout, successful order, and authorization errors.

### Performance budgets to establish before animation

These are proposed budgets requiring owner/engineering approval, not current
measurements:

- No new runtime animation dependency unless CSS/browser primitives cannot
  meet the interaction.
- Keep initial homepage JavaScript and image payload measured and capped per
  release; establish numbers with Lighthouse on representative mobile
  hardware before choosing exact thresholds.
- Reserve image dimensions/aspect ratios to avoid cumulative layout shift.
- Prefer lazy loading below-the-fold media and avoid autoplay video.
- Verify interaction latency and checkout usability on a constrained network.

## 5. Zero-regression quality gates

Every implementation PR should use this order:

1. Capture the current baseline: `npm test`, `npm run typecheck`,
   `npm run lint`, `npm run build`, and `npm run test:e2e`.
2. Add or update the smallest focused unit/API test for the changed
   invariant.
3. Run route smoke tests for root, Bengali, English, invalid routes, product,
   category, account, checkout, tracking, and admin gate.
4. Run Bengali/English and desktop/mobile browser checks.
5. For commerce changes, test quote authority, configured weights,
   reservation, duplicate submissions, concurrent buyers, cancellation,
   dispatch, returns, COD reconciliation, and private tracking.
6. For admin changes, test each staff role, unauthorized access, upload/CMS,
   product save, order transitions, export/print, and audit behavior.
7. Review the diff for unrelated source, schema, dependency, or design-study
   changes.

PRs should be small and isolated:

- Route acceptance repair.
- Media workflow stabilization.
- Domain/service extraction.
- Storefront feature extraction.
- Admin feature extraction.
- Creative UI enhancement.

Rollback is a revert of the isolated PR after confirming database migration
compatibility. No destructive migration, mass rewrite, or source-code image
replacement is an acceptable rollback strategy.

## 6. README finalization plan

The current `README.md` is useful but contains historical statements that
must be refreshed only after implementation phases. The final README should
contain:

- Purpose, scope, demo-data warning, and Concept A reference.
- Authoritative root-versus-`hosting-preview/` boundary.
- Full directory and important-file map.
- Frontend, API, service, database, auth, cart, checkout, inventory, order,
  admin, analytics, and integration data flows.
- Complete route/page table with Bengali/English behavior and known limits.
- Component ownership and dependency boundaries.
- Database tables, migration policy, and backup/restore considerations.
- Product, package-weight, stock, price, reservation, return, COD and
  permission rules.
- Admin dashboard operations, role matrix, CMS editing, image upload,
  replacement, demo labeling, and troubleshooting.
- Development setup, safe local database usage, environment variables,
  branch/PR workflow, tests, route smoke, and debugging commands.
- Production considerations: maintained auth/MFA, PostgreSQL, rate limits,
  media growth, policies, SEO, privacy, monitoring, backups and no-secrets
  rules.
- Implemented, incomplete, deferred, and owner-approval roadmap.

### README completion checklist

- [ ] Refresh all test counts and browser verification claims from the final
  CI/local run.
- [ ] Remove or clearly date historical hosted-preview claims.
- [ ] Link to the final architecture, route, media, operations, deployment,
  design-system, and progress documents.
- [ ] Document every supported route and the intentional `/bn` default.
- [ ] Document role permissions and the no-default-password owner setup.
- [ ] Document exact CMS image replacement workflow without changing source.
- [ ] Document demo asset labeling and unverified-image language.
- [ ] Document checkout/inventory invariants and test commands.
- [ ] Document known incomplete features and owner decisions.
- [ ] Owner reviews for clarity, business claims, contact details, policies,
  social links, and production readiness.
- [ ] Update README in a dedicated documentation PR after code phases, not in
  R0.

## 7. Decisions needing owner approval

- Is a neutral content-image label sufficient, or should the owner maintain
  explicit image provenance/approval metadata?
- Should a minimal media list/reference view be added to the existing media
  table, or is URL/path editing adequate for the private demo?
- Are base64 database media and the current 2 MB limit acceptable until
  production operations are designed?
- Which exact Concept A motion intensity and performance budget should be
  approved?
- Which social links, contact values, policies, product claims, and
  photography are approved for publication?

