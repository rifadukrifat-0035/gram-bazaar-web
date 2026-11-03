# Gram Bazaar — পূর্ণ কাজের সারসংক্ষেপ ও পরবর্তী review পরিকল্পনা

তারিখ: ৩ নভেম্বর ২০২৬। পর্যালোচিত source checkpoint: `414f311187526c735951dd6284ab0738cf499d6c`। এটি implementation handoff, exhaustive security/code audit-এর ফল নয়। এই নথি তৈরির সময় application code বা live deployment পরিবর্তন করা হয়নি।

Repository: https://github.com/rifadukrifat-0035/gram-bazaar-web

Private demo: https://gram-bazaar-rajshahi-demo.foxymole1.chatgpt.site

## ১. আমরা কী বানাতে চেয়েছিলাম

রাজশাহির Gram Bazaar-এর জন্য বাংলা ও ইংরেজিতে একটি custom e-commerce platform। শীতের খেজুরের গুড়, মৌসুমি আম এবং পরবর্তী কৃষিপণ্য একই ব্যবস্থায় বিক্রি হবে। লক্ষ্য ছিল শুধু homepage নয়, customer shopping থেকে stock, order processing, delivery, COD reconciliation এবং business reporting পর্যন্ত একটি সম্পূর্ণ ব্যবস্থা।

ব্যবসায়িক লক্ষ্য ছিল premium storefront, সহজ mobile checkout, guest ও registered customer, weight-based products, shared bulk stock, Home Delivery এবং Hub/Courier Office Pickup, editable prices/charges, admin dashboard, customer account, CMS, privacy-conscious analytics এবং ভবিষ্যতে courier/notification/payment integration। বর্তমান code-এ “Half delivery” কথাটিকে hub pickup হিসেবে model করা হয়েছে। ব্যবসার প্রকৃত অর্থ ও নিয়ম launch-এর আগে নিশ্চিত করতে হবে।

পরবর্তী নির্দেশ অনুযায়ী প্রথম deliverable private interactive demo, দাম/স্টক/ডেলিভারি চার্জ dummy, checkout COD-only, নতুন private GitHub repository এবং বিদ্যমান public Python repository অপরিবর্তিত রাখার সিদ্ধান্ত হয়েছে। অনলাইন payment gateway এখনকার আবশ্যিক scope নয়।

মূল বিস্তারিত চাহিদা `docs/ORIGINAL_REQUIREMENTS.md`-এ আছে। তার ৩৪টি section-এর সব acceptance criteria এখনো সম্পূর্ণ হয়নি। বর্তমান অবস্থাকে production-ready বলা যাবে না।

## ২. এখন কোথায় কী আছে

| জায়গা | কী আছে | কীভাবে ব্যবহার করতে হবে |
| --- | --- | --- |
| Repository root | সর্বশেষ Next.js application, SQL migrations, tests, images, docs | মূল feature development ও review এখান থেকে শুরু করুন |
| `hosting-preview/` | আলাদা Vinext + Cloudflare D1 hosted demo source snapshot | নিজস্ব package/lockfile ও hosting configuration দিয়ে আলাদাভাবে চালাতে হয় |
| Private demo URL | আগে publish করা hosted version | GitHub main-এর সর্বশেষ source-এর সমান নয় |
| পুরোনো public `gram-bazaar` repository | আগের আলাদা Streamlit/FastAPI project | এই কাজের সময় পরিবর্তন করা হয়নি |

Source upload commit-এ মোট ১৯৮টি file ছিল। GitHub blob hash-এর সঙ্গে স্থানীয় source hash মিলিয়ে সবগুলো যাচাই করা হয়েছে। Dependencies, build output, local databases, secrets, browser state ও runtime caches আপলোড করা হয়নি।

**সবচেয়ে গুরুত্বপূর্ণ বিভ্রান্তি:** root এবং `hosting-preview/` দুটো independent application tree। Shared-looking files এখন actual shared package নয়। একটিতে edit করলে অন্যটি আপনা থেকে বদলায় না। GitHub commit করলেও live site নিজে থেকে deploy হয় না।

## ৩. পরিকল্পিত stack এবং বাস্তব implementation

| স্তর | বাস্তবে কী ব্যবহার হয়েছে | সীমা/পার্থক্য |
| --- | --- | --- |
| মূল full stack | Next.js App Router, React, TypeScript | catch-all page ও API handler-এ অনেক routing জমেছে |
| Styling | custom CSS ও Lucide icons | root-এ প্রস্তাবিত Tailwind/shadcn architecture ব্যবহার হয়নি |
| Validation | Zod | business validation server-এ আছে, সব UX/error state audit হয়নি |
| Database | local PGlite, external PostgreSQL-এর জন্য `pg` | root-এ ORM নয়, parameterized SQL |
| Authentication | custom scrypt password hashing ও opaque cookie sessions | maintained auth provider, recovery, verification, MFA বাকি |
| Language | explicit Bengali/English fields ও custom UI translation | next-intl নয়, পূর্ণ translation audit বাকি |
| Tests | Node test runner + real route handler calls, Playwright scenarios | Vitest/RTL নয়, browser suite pass হয়নি |
| Hosted adapter | Vinext, Workers, D1, Drizzle schema/migrations | root PostgreSQL adapter-এর সমতুল্য বলে ধরে নেওয়া যাবে না |

Private demo দ্রুত চালানোর জন্য D1 hosting adapter তৈরি হয়েছিল। এতে PostgreSQL service queries-এর সীমিত dialect translation এবং revision-based atomic batch retry আছে। এটি general PostgreSQL compatibility layer নয়। নতুন query/transaction যোগ করলে আলাদাভাবে যাচাই করতে হবে। Hosted password hashing WebCrypto PBKDF2, root-এর scrypt-এর সঙ্গে আলাদা। সরাসরি user/password database copy করার পরিকল্পনা নিরাপদ ধরে নেওয়া যাবে না।

## ৪. কোন ফাইলে কী কাজ

| File / directory | দায়িত্ব |
| --- | --- |
| `app/[[...path]]/page.tsx` | `/bn`, `/en`, shop/product/category/account/policy routing, server catalogue load, metadata, invalid routes |
| `app/layout.tsx`, `app/globals.css` | document shell, global design, layout, responsive styling ও animations |
| `app/not-found.tsx`, `app/robots.ts` | not-found page ও demo indexing policy |
| `components/Storefront.tsx` | homepage, catalogue, product, cart, checkout, account, tracking, static content UI |
| `components/Admin.tsx` | dashboard, products, orders, stock, content, shipping, reporting, customer notes, reviews UI |
| `components/Timeline.tsx` | order history/status display |
| `components/client.ts` | client API helper, amount display, localized error handling |
| `app/api/[...path]/route.ts` | catalogue/media/auth/order/tracking/account/events/admin endpoints, validation ও role boundary |
| `lib/domain.ts` | checkout/product schemas, phone normalization, price arithmetic, shipping calculation, allowed state transitions |
| `lib/orders.ts` | order transaction, authoritative prices, reservation, idempotency, dispatch/cancel handling, history/audit |
| `lib/auth.ts` | password hash, sessions, role checks, database rate limits |
| `lib/db.ts` | PGlite/PostgreSQL connection, query, transaction ও migration execution |
| `lib/catalog.ts` | public catalogue projection, approved review content, private data বাদ দেওয়া |
| `lib/metrics.ts` | today/7-day/30-day consented tab sessions, pageviews, source counts ও conversion summary |
| `lib/locale.ts` | Bengali order/payment labels এবং selected error translations |
| `lib/browser-id.ts` | browser-safe random ID generation |
| `lib/seed.ts` | demo products, stock, prices, shipping এবং content defaults |
| `lib/integrations.ts` | courier, notification, payment contracts ও disabled implementations |
| `migrations/001_initial.sql` | initial commerce/auth/media/analytics schema |
| `migrations/002_customer_tools.sql` | carts, preferences, customer notes, moderated reviews |
| `scripts/setup.ts` | schema initialization, demo seed, optional owner creation |
| `tests/core.test.ts` | ১৮টি domain/database/API test |
| `tests/e2e/storefront.spec.ts`, `playwright.config.ts` | browser scenario definitions |
| `public/` | SVG placeholders ও পাঁচটি AI-generated demo WebP asset |
| `compose.yaml`, `.env.example`, `next.config.ts` | local PostgreSQL option, environment examples ও framework configuration |
| `package.json`, `package-lock.json` | commands ও reproducible dependency versions |
| `docs/` | requirements, architecture, operations, deployment, reports ও test output |

Hosted source-এর গুরুত্বপূর্ণ আলাদা files: `hosting-preview/lib/db.ts`, `lib/auth.ts`, `db/schema.ts`, `drizzle/`, `worker/index.ts`, `vite.config.ts`, `.openai/hosting.json` এবং `app/chatgpt-auth.ts`। তার API route-এ owner-only ChatGPT entry আছে। `components/ui/`, `examples/` ও বহু hosting helper starter থেকে এসেছে—সব file custom feature implementation বা বাস্তবে ব্যবহৃত component নয়।

## ৫. Customer-facing কাজের অবস্থা

| Feature | বর্তমান implementation | কী বাকি |
| --- | --- | --- |
| বাংলা/ইংরেজি | `/bn`, `/en`, bilingual catalogue/content, language switch | সব label/error/state ও route switching browser audit |
| Homepage | announcement, hero, categories, product sections, story, ordering explanation, reviews/FAQ/footer content | final desktop/mobile design acceptance, real assets/copy |
| Shop | catalogue, search, sorting, availability/category filtering | বড় catalogue performance, filter UX review |
| Product | name/description, image, package weight, add-to-cart/Buy Now | proper multi-image gallery, richer specifications, configured min/max/step |
| Cart | quantities, package weights, totals, local persistence, logged-in DB cart sync | cross-device merge/race, logout/login ও stock-change scenarios |
| Wishlist | local browser wishlist | account-level persistence নেই |
| Checkout | guest COD, contact/address, alternate phone, saved-address selection, home/hub charge, summary | পূর্ণ district/upazila dependent dataset ও courier coverage rules |
| Confirmation/tracking | order reference/private token, history/status, last-order session storage | browser recovery flow এবং practical owner/customer walkthrough |
| Account | register/login/logout, order history, saved addresses, preference save | password reset, email verification, MFA, reorder, richer preferences |
| Reviews | নিজের delivered order-এর product review, pending moderation, approved public display | complete successful review/moderation browser workflow test |
| Policies/content | about/contact/FAQ/shipping/returns/privacy/terms | owner-approved final policy ও contact/social verification |

এই UI-গুলো code-এ আছে। প্রতিটির end-to-end browser acceptance সম্পূর্ণ হয়েছে—এমন দাবি করা হচ্ছে না। Order confirmation checkout flow-এর অংশ, প্রতিটি conceptual page-এর জন্য আলাদা route file নেই।

## ৬. Order, stock এবং COD কীভাবে কাজ করে

মূল order path হলো browser checkout → schema validation → server catalogue/price reload → product-wise total grams গণনা → stock reservation transaction → order/item snapshot save → reference/private token → admin processing। Browser পাঠানো দামকে final price হিসেবে বিশ্বাস করা হয় না। Expected total দিলে পুরোনো quote বদলে গেলে order reject হয়।

টাকা integer poisha, ওজন integer gram। ৫০০ গ্রাম ও ১ কেজি আলাদা stock pool নয়—একই bulk stock থেকে কমে। একই product একাধিক cart line-এ থাকলেও aggregate quantity যাচাই হয়। Exact duplicate submission একই order ফেরায়, এক key দিয়ে আলাদা payload reject হয়।

মূল status path `awaiting → confirmed → packing → ready → shipped → delivered`। অনুমোদিত জায়গায় cancel, failed delivery, redelivery, return ও refund status আছে। Invalid jump reject হয়। Cancellation reserved quantity release করে। Dispatch stock ও reservation consume করে। Return হলে পণ্য সরাসরি sellable stock-এ ফেরত যায় না। Staff inspection/adjustment দরকার।

COD payment state shipment status থেকে আলাদা—`pending`, `collected`, `settled`। Parcel পাঠালেই টাকা এসেছে ধরে নেওয়া হয় না। Refund status record করা মানে payment provider দিয়ে টাকা ফেরত দেওয়া নয়।

Local PGlite transaction tests pass করেছে। PostgreSQL path-এ advisory lock এবং row lock আছে, কিন্তু real PostgreSQL multi-connection contention test হয়নি। D1 adapter-এ একই safety independently verify করতে হবে। পুরোনো awaiting COD order কতক্ষণ পরে expire হবে, সেই policy ও automation নেই।

## ৭. Admin ও business management

Product/category edit, bilingual descriptions, price/cost, allowed package weights, availability, featured flag, stock threshold ও inventory adjustment আছে। PNG/JPEG/WebP upload-এর size/signature check আছে, HTML/SVG upload reject হয়। বর্তমানে product model একটি image URL রাখে।

Order list/detail, workflow updates, manual shipment reference, COD state, history/audit, CSV export ও print invoice view আছে। Customer notes এবং order-history view যোগ হয়েছে। Owner/admin/order/inventory/content ধরনের role restrictions আছে, কিন্তু complete staff onboarding/revocation console ও production identity workflow হয়নি।

CMS-এ hero/announcement, business info, story-related image references, FAQ ও policies-এর basic settings রাখা যায়। এটি flexible page builder নয়। FAQ structured multi-entry editor এবং seasonal publishing workflow আরও গুছানো দরকার।

Reporting-এ delivered revenue, product cost snapshots থেকে margin, pending/settled COD, status/stock counts, event summaries আছে। Product margin পূর্ণ ব্যবসার net profit নয়—overhead, actual courier expense, tax, damage ও complete refund accounting অন্তর্ভুক্ত নয়। Order API-তে ৫০০ order cap, review list-এ ১০০ limit আছে, proper pagination/filtering বাকি।

## ৮. Database map

| Tables | কাজ |
| --- | --- |
| `users`, `sessions` | customer/staff identity, role, addresses, hashed session token |
| `categories`, `products` | bilingual catalogue, price/cost, stock/reserved grams |
| `orders` | customer details, immutable item/pricing snapshot, status/payment, shipment/history |
| `inventory`, `audit` | stock movements ও administrative activity |
| `settings`, `media` | CMS/shipping configuration ও image data |
| `events`, `rate_limits` | first-party events ও request throttling |
| `carts`, `preferences` | account cart ও saved language |
| `customer_notes`, `reviews` | private notes ও delivered-purchase review moderation |

Hosted snapshot-এর D1 schema root-এর latest schema-এর সমান নয়। সেখানে transaction coordination-এর জন্য `revisions` আছে, root-এর নতুন customer-tools migration সরাসরি SQLite-এ চালানো যাবে না।

Root migration runner বর্তমানে sorted SQL files replay করে। `IF NOT EXISTS` current schema-র জন্য কাজ করে, কিন্তু production-grade applied-version ledger/upgrade/rollback strategy এখনো দরকার। `setup`-এ demo seed-ও চলে, তাই production migration এবং demo seed আলাদা করা উচিত। Seed `ON CONFLICT DO NOTHING` ব্যবহার করে—seed file edit করলেই existing database-এর দাম/image নিজে বদলাবে না।

## ৯. Dummy catalogue, delivery এবং images

| Product | Seed price / kg | Initial bulk stock |
| --- | --- | --- |
| পাটালি গুড় | ৳৫০০ | ৬০ কেজি |
| ঝোলা গুড় | ৳৪৫০ | ৪০ কেজি |
| দানাদার গুড় | ৳৪৮০ | ৩৫ কেজি |
| চকলেট আকৃতির গুড় | ৳৬০০ | ২৫ কেজি |
| হিমসাগর আম | ৳১৮০ | ০, seasonal |
| রূপালী আম | ৳২২০ | ০, seasonal |

Seed shipping: Rajshahi district home ৳১২০/hub ৳৮০। অন্য district home ৳১৬০/hub ৳১২০। Additional per-kg fee default ০। Rajshahi detection district text match-এর ওপর নির্ভর করে। এগুলো courier-approved tariff নয়, comprehensive Bangladesh delivery zoning-ও নয়।

`patali-demo.webp`, `mango-demo.webp`, `liquid-demo.webp`, `granulated-demo.webp`, `chocolate-demo.webp` তৈরি করা হয়েছে। Root seed বর্তমানে patali/mango WebP ব্যবহার করে, liquid/granulated/chocolate এখনো SVG reference করে। অর্থাৎ asset তৈরি/আপলোড হওয়া এবং storefront-এ ব্যবহার হওয়া এক কথা নয়। Hosted snapshot-এ patali ও mango WebP আছে। এগুলো AI-generated demo imagery, বাস্তব পণ্যের photograph নয়।

## ১০. Analytics, integration ও security

Opt-in client events দিয়ে pageview/cart/checkout সংগ্রহ এবং consented completed-order event আছে। `lib/metrics.ts` today/7/30-day distinct tab sessions, pageviews, source pageview counts ও session conversion দেয়। এগুলো verified unique people নয়, revenue conversion বা active-user count-ও নয়। Consent withdrawal, retention/deletion enforcement এবং collection abuse আরও review করতে হবে।

Courier booking/tracking, email/SMS এবং online payment interfaces আছে, কিন্তু providers configured নয়। Disabled adapters error দেয়, success দাবি করে না। Manual courier reference usable, automated courier integration নয়। Notification templates থাকলেও message পাঠানোর provider/outbox/retry worker নেই।

বর্তমান security controls: parameterized SQL, Zod, role checks, same-origin mutation policy, HttpOnly session cookies, production Secure cookie, hashed session/tracking secrets, upload restrictions, public response থেকে cost/PII বাদ এবং CSV formula escaping। এগুলো security audit সম্পন্ন হওয়ার সমতুল্য নয়।

বাকি security কাজ: maintained auth/recovery/MFA/session management, trusted-proxy-aware rate limits, CSP, image decode/re-encode, object storage strategy, logging/monitoring, privacy retention, dependency/security review, backup restoration এবং penetration testing। কিছু global rate-limit bucket সব user-কে একসঙ্গে প্রভাবিত করতে পারে।

## ১১. ঠিক কী পরীক্ষা হয়েছে

Root `npm test`: ১৮ pass, ০ fail। Covered cases:

1. Integer money ও half-kilogram price arithmetic।
2. Weight-based shipping ও disabled method।
3. Bangladesh phone normalization।
4. Password hash comparison।
5. Invalid order-state transition।
6. Server-authoritative price ও duplicate request reservation।
7. Concurrent buyers-এর shared stock overselling protection।
8. Duplicate product lines-এর aggregate stock।
9. Dispatch/return inventory ও pending COD।
10. Invalid variant/seasonal purchase rejection।
11. Unauthenticated admin ও cross-origin mutation rejection।
12. Private tracking token ও PII omission।
13. Registration/cookie/logout এবং customer role denial।
14. Protected raster upload ও image round-trip।
15. Rajshahi/outside delivery rates।
16. Changed quote rejection, stock reservation না হওয়া।
17. Owner login, guest order visibility/confirmation, COD pending।
18. Account cart privacy ও unowned/unfulfilled review rejection।

একটি test-এর নাম একটি সীমিত set of assertions বোঝায়, সম্পূর্ণ feature acceptance নয়। Tests temporary PGlite database ও real route handler calls ব্যবহার করে। PostgreSQL deployment, HTTP proxy, D1 এবং browser UI একই suite-এ পরীক্ষিত নয়। Root TypeScript, ESLint ও Next production build পাস করেছে।

Hosted HTTP checks-এ catalogue, `/bn` ও `/en`, guest COD order, identical retry, correct-token tracking, wrong-token rejection ও unauthenticated admin rejection যাচাই হয়েছে। Full hosted browser checkout/owner dashboard acceptance হয়নি। Local Chromium launch socket permission error-এ আটকে যাওয়ায় Playwright scenarios pass দাবি করা যাবে না। Mobile, accessibility, Lighthouse, load, backup-restore এবং production security audit বাকি।

## ১২. কোথায় এলোমেলো হয়েছে এবং review-এর অগ্রাধিকার

| বিষয় | প্রভাব | করণীয় |
| --- | --- | --- |
| দুই application copy | feature ও bugfix drift | canonical root ধরে adapter/shared module strategy ঠিক করা |
| বড় component/handler | review ও regression isolation কঠিন | Storefront প্রায় ১৫৮৬ line, Admin ১১৩৪, API ৪৫৪—feature অনুযায়ী ভাগ |
| পুরোনো progress docs | reviewer ভুল status ধরতে পারে | historical হিসেবে label করে এই নথিকে current checkpoint ধরা |
| latest root features hosted নয় | demo দেখে latest code বোঝা যাবে না | parity checklist, adapter tests, তারপর authorized deployment |
| generated images unreferenced | asset ও UI state আলাদা | seed/CMS reference review, existing DB update পরিকল্পনা |
| root raw SQL বনাম D1 translation | নতুন SQL silently incompatible হতে পারে | explicit adapter contract ও real DB tests |
| scattered language strings/`any` | maintainability ও type safety কম | typed entities, dictionaries, schemas/services ভাগ |
| starter files বহু | custom কাজ বনাম unused scaffolding অস্পষ্ট | dependency/import audit-এর পরে unused files বাদ |
| secrets excluded | clone করেই live data/auth পাওয়া যাবে না | environment/setup/deployment instructions অনুযায়ী provision |

এগুলো inspection-এ পাওয়া structural limitations ও review targets। সবগুলোকে proven runtime bug বলা হচ্ছে না। বিশেষভাবে review করতে হবে cart merge races, login-এর পর saved address loading, preference save বনাম automatic application, guest order/account association, confirmation token recovery, keyboard focus ও modal accessibility।

## ১৩. পূর্ণ কাজ শেষ করার প্রস্তাবিত ক্রম

### Phase A — Source ও documentation গুছানো

Root Next app-কে primary development source রেখে feature folders বানানো। Storefront/Admin/API থেকে independent modules বের করা। Shared business logic ও host adapters-এর boundary লেখা। পুরোনো docs supersede/label করা। Root ও hosted feature parity checklist তৈরি করা। CI-তে unit/API tests, typecheck, lint ও build যোগ করা। GitHub upload হয়েছে, CI/auto-deploy এখনো হয়নি।

Acceptance: নতুন reviewer কোন file কোথায় edit করবে জানবে, এক feature-এর business logic দুই জায়গায় অজান্তে আলাদা হবে না, CI automated checks দেখাবে।

### Phase B — Commerce correctness review

Order, stock, pricing, shipping, COD, role permissions, account ownership এবং idempotency line-by-line review। PostgreSQL ও D1 concurrency/integration tests। Setup migration ledger, seed separation ও backup restore। Cart sync conflicts, stale quote ও order recovery resolve করা।

Acceptance: duplicate order/oversell/unauthorized order access না হওয়া, restart/restore-এর পরে consistency, tested cancellation/return/retry workflow।

### Phase C — Customer ও admin acceptance

Desktop/mobile-এ guest checkout এবং registered checkout থেকে owner confirm, pack, ship, deliver, payment collection/settlement পর্যন্ত walkthrough। Bengali/English switch, failed validation, stock changes, image upload, notes, reviews, CSV/print ও keyboard navigation পরীক্ষা। District/upazila ও delivery coverage data যোগ।

Acceptance: agreed screen sizes-এ screenshots ও reproducible passing browser tests, সব blocking errors resolved।

### Phase D — Content ও visual completion

Real merchandise images, product names, package rules, contact/social links, FAQ এবং policies confirm। Unused generated assets সঠিকভাবে connect/replace। Multi-image gallery, accessible dialogs, loading/empty/error states, reduced motion, fonts এবং performance finish।

Acceptance: dummy data ও unsupported marketing claim ছাড়া owner-reviewed storefront।

### Phase E — Production services ও release

Hosting/database/domain সিদ্ধান্ত, maintained identity, monitoring, secure environment secrets, backup schedule/restore, privacy retention, production SEO। Courier/notification integrations প্রয়োজন ও credentials অনুযায়ী পরে। COD রাখলে online gateway launch blocker নয়।

Acceptance: tests, operational checklist, rollback ও restore evidence, final owner approval-এর পরে public launch। তার আগে private demo-তেই থাকব।

## ১৪. পরবর্তী developer/reviewer কোথা থেকে শুরু করবেন

প্রথমে এই নথি, `docs/ORIGINAL_REQUIREMENTS.md`, `README.md`, তারপর `lib/domain.ts`, `lib/orders.ts`, `lib/auth.ts`, `lib/db.ts`, migrations ও `tests/core.test.ts` পড়ুন। তারপর API boundary, Storefront/Admin এবং hosting adapter তুলনা করুন। Build pass বা ১৮ test pass দেখে পুরো specification complete ধরে নেবেন না।

Root-এ `npm ci`, `npm run setup`, `npm run dev` দিয়ে local demo চালানো যায়। Owner credential setup-এর secure command README-তে আছে। PGlite database একসঙ্গে এক process দিয়ে ব্যবহার করতে হবে। Production server-এর জন্য `DATABASE_URL`, অথবা local build-test-এর জন্য explicit `ALLOW_LOCAL_DB=true` প্রয়োজন।

বর্তমান practical deliverable হলো editable, versioned source + tested core commerce APIs + private hosted demo। বাকি কাজ হলো source consolidation, full review, browser acceptance এবং production hardening।
