# R7 Master Requirement Matrix

Date: 2026-11-09 (Asia/Dhaka)

Baseline for R7H: `a7e3fc2bc1ddce7cca19f1bf266e6dd5bac09007`  
Accepted implementation checkpoint: `65f691b07c866cbf434009bce2f7d7ba5a946868`  
Acceptance run: `42570317134`

Classification legend:

- **Implemented and verified**
- **Implemented but needing additional evidence**
- **Defective and actionable**
- **Intentionally deferred**
- **Requires owner/provider approval**
- **Not applicable or superseded**

## Customer journeys

| Requirement | Code / evidence | Final classification | Notes |
| --- | --- | --- | --- |
| English-first root and stable EN/BN routes | storefront routing, R7E/F tests, full E2E | Implemented and verified | Root remains English-first; language switch preserves product slug. |
| Landing/homepage and seasonal catalogue | Storefront, catalogue APIs, desktop/mobile E2E | Implemented and verified | Nationwide-neutral public copy retained. |
| Search/filter/navigation | search route, ProductCard/navigation, owner-review empty state | Implemented and verified | Synthetic empty-state evidence retained. |
| Product details/media galleries | Product, gallery/media security tests | Implemented and verified | Demo provenance remains explicit. |
| Quantity/package presentation | purchase rules, package metadata, R7E/F tests | Implemented and verified | Non-mass sale pricing fails closed until approved semantics exist. |
| Cart/bag interactions | shopping cart + R7G motion layer | Implemented and verified | Cart state, not motion state, remains truth. |
| Guest COD checkout | order transaction path, focused/full E2E | Implemented and verified | Server recalculates price/stock/shipping. |
| Registration/login/logout | auth handlers + browser tests | Implemented and verified | Synthetic accounts only in evidence. |
| Account/order history | account API and full E2E | Implemented and verified | Private projection enforced. |
| Private order tracking | tokenized track API + R7D tests + new owner evidence | Implemented and verified | Explicitly recorded-state tracking, not live courier GPS/ETA. |
| Loading/empty/error/retry | storefront/admin states + owner evidence | Implemented and verified | Includes admin loading/retry error. |
| Mobile/desktop responsiveness | full desktop/mobile + owner evidence | Implemented and verified | Automated browser coverage; physical devices remain external. |
| Five-litre mustard oil | seed/package guards | Requires owner/provider approval | Draft, stock 0, shipping weight unknown, non-orderable. Real business truth required. |

## Admin and operations

| Requirement | Code / evidence | Final classification | Notes |
| --- | --- | --- | --- |
| Product create/edit/draft/publish | Admin, product handlers, RBAC tests | Implemented and verified | Inventory role cannot alter owner package metadata. |
| Inventory/stock reservation | inventory/order transaction code, PostgreSQL concurrency | Implemented and verified | Reservation locking/release covered. |
| Concurrent cart/checkout | cart/order tests + PostgreSQL verifier | Implemented and verified | No duplicate reservation consumption observed in tested boundaries. |
| Order confirmation/review | R7B OrderReview + tests | Implemented and verified | Approval is explicit and revision fenced. |
| Approve/Hold/Resume/Reject | R7B flow + browser/unit/native tests | Implemented and verified | Hold retains reservation; resume requires fresh approval; reject releases reservation. |
| Cancellation/refund boundaries | orders/admin state machine | Implemented and verified | Returns do not auto-return stock to sellable inventory. |
| COD accounting/private reporting | reporting/admin APIs | Implemented and verified | Financial exports exclude customer contact details. |
| Manual shipment/dispatch | ShipmentEditor + API | Implemented and verified | Manual evidence distinguished from provider truth. |
| Unknown courier recovery | R7C courier safety + focused/native tests | Implemented and verified | Unknown outcome blocks duplicate booking/dispatch until reconciliation. |
| Delivery charge/zone configuration | shipping settings/rules | Implemented and verified | Final real rates/coverage remain owner approval. |
| Notification outbox | outbox + disabled-provider tests | Implemented and verified | External delivery disabled. |
| Admin role/revocation races | auth/RBAC/concurrency tests | Implemented and verified | Fresh revocation/concurrency checks pass. |
| Live courier automation | deliberately disabled | Requires owner/provider approval | No live provider activation in R7H. |

## R7G premium interaction

| Requirement | Final classification | Notes |
| --- | --- | --- |
| Animate only after confirmed cart mutation | Implemented and verified | Focused R7G E2E + source review. |
| Real bag count is sole displayed quantity truth | Implemented and verified | Presentation layer cannot own cart state. |
| Rapid independent flights | Implemented and verified | Independent IDs tested. |
| 620 ms duration/cleanup | Implemented and verified | Existing accepted R7G behavior preserved. |
| Route/unmount cleanup | Implemented and verified | Focused E2E. |
| Off-screen/missing destination fallback | Implemented and verified | Flight skipped; status/cart truth retained. |
| Reduced-motion behavior | Implemented and verified | Flight creation skipped and CSS motion suppressed. |
| Keyboard/touch/focus | Implemented and verified | Automated coverage; physical assistive devices remain external. |
| Demo preview labeling | Implemented and verified | EN/BN illustration/demo labels, no real-product claim. |
| Presentation/server-state separation | Implemented and verified | R7H invariant forbids commerce/database imports. |
| Advanced real product cinematics | Intentionally deferred | Requires approved authentic media assets. |

## Security and privacy

| Requirement | Final classification | Notes |
| --- | --- | --- |
| Signup/auth ownership boundaries | Implemented and verified | Full Unit/API and browser auth coverage. |
| Customer/session auth | Implemented and verified | Cookie/session and logout regressions green. |
| Privileged MFA/recovery | Implemented and verified | Dedicated browser + offline retirement/rotation/revocation checks. |
| Session revocation | Implemented and verified | Security tests retained. |
| Role downgrade/concurrency | Implemented and verified | Native/app concurrency gates pass. |
| Protected admin/financial endpoints | Implemented and verified | RBAC and private projections covered. |
| CSRF/origin admission | Implemented and verified | Request tests and production startup policy retained. |
| CSP/nonce/browser policy | Implemented and verified | R7G did not weaken CSP; browser acceptance green. |
| HTTPS/TLS/HSTS in real deployment | Implemented but needing additional evidence | App assumptions exist; real hosting/reverse proxy not exercised. |
| Input/body validation | Implemented and verified | Zod and bounded request tests. |
| Safe error redaction | Implemented and verified | Full API regressions + private evidence policy. |
| Rate limiting | Implemented and verified | Application-level tests; real distributed production topology remains external. |
| Production startup refusal | Implemented and verified | Negative controls plus isolated positive HTTP control. |
| Cache/no-store protections | Implemented and verified | Readiness/private endpoints tested. |
| Public/private projections | Implemented and verified | R7C/R7D privacy tests. |
| Order-token security | Implemented and verified | Private token required; no raw provider leakage. |
| Privacy requests | Implemented and verified | Request boundaries only; destructive deletion remains human-policy controlled. |
| Media metadata stripping | Implemented and verified | R6 image-processing tests retained. |
| Private audit trails | Implemented and verified | Audit/review histories remain private. |
| PII in evidence/logs | Implemented and verified | Synthetic data + sanitized artifact; no third-party requests. |
| External penetration test | Not applicable or superseded | R7H is internal review, not third-party certification. |

## Secrets and dependencies

| Requirement | Final classification | Notes |
| --- | --- | --- |
| Tracked secret scan | Implemented and verified | Fresh offline scan PASS. |
| Known vulnerable production floors | Implemented and verified | Pinned security-floor checker PASS. |
| Production dependency audit | Implemented and verified | `npm audit --omit=dev`: 0 vulnerabilities. |
| Development dependency advisories | Implemented but needing additional evidence | One exact moderate dev-only chain, GHSA-g3hv-75wg-m249, remains upstream-constrained and is fail-closed by R7H classifier. |
| Lockfile integrity | Implemented and verified | `npm ci` used; no lockfile change in R7H. |
| Peer/dependency compatibility | Implemented and verified | Typecheck/lint/build/browser suites green on locked install. |

## Database and recovery

| Requirement | Final classification | Notes |
| --- | --- | --- |
| Migrations 001–016 immutable | Implemented and verified | Explicit R7H filename invariant + native replay checks. |
| Migration ledger/checksum behavior | Implemented and verified | Disposable PostgreSQL verifier. |
| Concurrent initialization/transactions | Implemented and verified | Native concurrency gates. |
| Application role/RLS assumptions | Implemented but needing additional evidence | Local/native tests pass; actual production Supabase role/RLS state must be independently verified. |
| Unauthorized private table access | Implemented and verified within test DB | Real production role grants remain external. |
| Backup/archive handling | Implemented and verified in disposable environment | Encrypted archive/rehearsal only. |
| Actual pg_dump/pg_restore rehearsal | Implemented and verified | Disposable PostgreSQL only. |
| Production Supabase backup/restore | Requires owner/provider approval | Not performed or claimed. |
| Missing/unreachable DB startup | Implemented and verified | Startup/readiness negative controls. |
| Legacy compatibility | Implemented and verified | Migration/full suite coverage retained. |

## Accessibility and performance

| Requirement | Final classification | Notes |
| --- | --- | --- |
| Keyboard/focus | Implemented and verified | Automated browser coverage. |
| Accessible names/status | Implemented and verified | Axe + focused interaction tests. |
| Headings/landmarks/forms/errors | Implemented and verified | Captured views pass automated scans. |
| Contrast | Implemented and verified | R7G contrast defect fixed; fresh Axe run green. |
| Reduced motion | Implemented and verified | R7G focused E2E. |
| EN/BN text wrapping | Implemented and verified | Desktop/mobile evidence. |
| Touch targets/narrow viewport | Implemented and verified in automated browser | Physical-device review remains external. |
| Images/alt/fallbacks | Implemented and verified | Provenance/fallback tests retained. |
| Browser zoom/manual screen reader | Requires owner/provider approval | Human NVDA/VoiceOver/TalkBack/zoom/device acceptance not performed. |
| CLS-sensitive animation | Implemented and verified | Fixed overlay + transform/opacity; no layout slot. |
| JS growth | Implemented and verified | +1,467 gzip bytes vs R7E/F, unchanged by R7H. |

## SEO, business truth and release hygiene

| Requirement | Final classification | Notes |
| --- | --- | --- |
| Canonical/hreflang | Implemented and verified | EN/BN alternates. |
| English x-default | Implemented and verified | R7H invariant retained. |
| Product/organization metadata | Implemented and verified for development content | Final merchant/business approval remains owner gate. |
| Unsupported quality/source claims | Implemented and verified | Demo/truth labels retained; no invented organic/chemical-free proof. |
| Development/staging noindex | Implemented and verified | Meta robots + disallow-all robots. |
| Public indexing | Intentionally deferred | Must not be enabled during R7H. |
| Real delivery contract/rates | Requires owner/provider approval | Development values are not production proof. |
| Photographs/prices/policies | Requires owner/provider approval | Owner must approve final business truth. |
| Public interactive preview | Intentionally deferred | R7H evidence is private Actions artifact/local loopback, not public staging. |

## R7H findings summary

| Finding | Severity / boundary | Disposition |
| --- | --- | --- |
| Owner evidence missing tracking/inventory/order review-dispatch and exact manifest | Engineering evidence completeness | Resolved; synthetic browser evidence expanded. |
| Full npm audit reports moderate dev-only minimatch advisory propagation | Development tooling | Explicitly classified and fail-closed; production audit remains zero. |
| Initial R7H static tests assumed wrong source shape | Test harness | Resolved without weakening invariant. |
| Initial admin order evidence used exact text locator on cell with nested date | Test harness | Resolved with deterministic row-local locator. |
| New runtime commerce/security defect found during R7H | Application runtime | None substantiated in final reviewed delta. |

## Gate separation

- **A — Engineering verification:** VERIFIED at implementation SHA `65f691b07c866cbf434009bce2f7d7ba5a946868`, run `42570317134`.
- **B — Owner/business verification:** OPEN.
- **C — External infrastructure verification:** OPEN.

Green A must never be substituted for B or C.
