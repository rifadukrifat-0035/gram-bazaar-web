# Owner operations

1. Stop the local app, create the owner using README, restart and sign into `/admin`.
2. Open Products. Add/edit bilingual names and descriptions, SKU, category, prices per kg in BDT, on-hand stock and low-stock threshold in kg, package weights in grams and seasonal status. A draft is hidden from shoppers. `active` is purchasable only with enough unreserved stock.
3. Upload PNG/JPEG/WebP photographs of at most 2 MB, or set an HTTPS image URL. Save the product after upload. Current cards label illustrations; replace that wording alongside actual merchandise photography before launch. One primary image per product is supported; galleries are pending.
4. Add categories below the product table. IDs are lowercase letters, numbers and hyphens. Existing IDs update the names.
5. Open Settings to edit the bilingual announcement, hero headings, subtitles, story, FAQ, contact information and policy drafts. The Storefront content & translations form accepts image paths such as `hero_image`, `mango_image` and `story_image`; to select the existing `/liquid-demo.webp` asset, enter that exact path in `story_image` and save the website content. A current `/liquid.svg` value is valid and remains selected until the owner changes it. Do not publish policy drafts or unverified business claims.
6. Set home-delivery and hub-pickup base/extra-kg fees separately. Enable only supported methods. Replace demonstration hubs with real pickup offices. Geography-based delivery zones are not yet implemented; district and upazila are entered manually.
7. New COD orders appear in Orders. Search by reference, customer or phone; filter by status. Review contact and delivery details before confirming.
8. Advance through awaiting → confirmed → packing → ready → shipped → delivered. A pre-shipment cancellation releases stock. Failed deliveries can be retried or returned; returned stock is not auto-restocked.
9. Book the parcel with your courier outside this app. Enter courier name, tracking reference and actual courier cost in the order. No booking is sent by the app.
10. After actual COD receipt, mark collected; after actual merchant settlement, mark settled. Shipment itself never means payment received. Refund recording is separate from inventory.
11. Use Export CSV for the currently filtered order set (current API cap: 500 recent records). Use Print invoice inside an open order. Browser tests exercise both actions, but generated CSV contents and printed invoice output still require focused validation.
12. Review consented analytics and audit history. Zero values mean no recorded events, not fabricated example traffic.

Customer accounts use email/password and can store up to five address strings. Browser acceptance now covers bilingual registration/login, session persistence, logout, saved-address selection at checkout, customer order history, private tracking, invalid tracking tokens, validation, and the customer-to-admin boundary on desktop and mobile. Password reset/email verification, server cart merge, reorder, reviews and customer notes remain pending. Users may check out as guests.

## Safe browser acceptance tests

Run `npm run test:e2e` only after `npm run build`. The Playwright configuration
uses the fixed loopback target `http://127.0.0.1:4173` with
`reuseExistingServer: false`. Its server wrapper creates a unique
`gram-bazaar-e2e-*` directory under the OS temporary directory, runs the
idempotent schema/demo seed there, and deletes only that directory on exit.
`E2E_ISOLATED=true` makes `backend/lib/db.ts` fail closed unless the test sentinel
database URL and the unique temporary directory are both present; it then
uses PGlite and never PostgreSQL. The wrapper does not print database URLs or
credentials and does not use hosted preview or public endpoints.

The current browser suite verifies English and Bengali catalogue navigation,
search, category and availability filtering, sorting, empty result rendering,
browser-local wishlist persistence and zero-card empty state, cart weight/quantity/
subtotal/removal/refresh behavior, English COD checkout, and Bengali COD
checkout with a private order token. Account-authenticated customer workflows and tracking form submission are now
verified with disposable users and orders. Owner and inventory/orders staff
browser workflows now cover sign-in, role-scoped navigation, order transitions,
product creation, image upload/assignment, customer notes, analytics, CMS
settings, CSV export and invoice printing on desktop and mobile. COD payment
state controls and courier-detail editing remain API/unit verified rather than
browser verified.

Staff roles exist at the API boundary (`owner`, `admin`, `orders`, `inventory`). The UI for provisioning/revoking staff does not yet exist. Do not give a customer a staff role manually without a verified business requirement and an audit process.
