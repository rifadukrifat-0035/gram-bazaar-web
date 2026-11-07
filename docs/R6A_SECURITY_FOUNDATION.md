# R6A — Security Foundation & Threat Model

## Executive Summary

R6A establishes the production security baseline for Gram Bazaar. It introduces strict environment isolation, production configuration validation, streamed request-size protection against denial-of-service, safe error handling that eliminates database fingerprinting, comprehensive security headers with a restrictive Content Security Policy (CSP), and runtime configuration ensuring Zod operates without `eval` or `new Function("")`.

All pre-existing features, transactions, bilingual capabilities, and domain guarantees from R1 through R5 are strictly preserved.

---

## 1. Threat Model

### 1.1 Critical Assets & Protection Boundaries

| Asset | Sensitivity | Boundary & Protection Mechanism |
|---|---|---|
| **Customer Personal Data (PII)** | High | Names, phone numbers, and delivery addresses are never exposed to public routes or guest tracking. Administrative order exports require `owner` or `admin` roles. |
| **Inventory & Stock Counts** | High | Bulk stock is tracked in grams; concurrent checkout mutations use row locking (`FOR UPDATE`) and transaction serialization to prevent overselling. |
| **Procurement Costs & Financials** | High | Product procurement costs (`products.cost`) and order snapshot costs (`orders.cost_items`) are strictly forbidden from public catalogue, customer accounts, and order tracking, and restricted to `owner`/`admin`. |
| **Authentication & Sessions** | High | Passwords hashed using salted `scrypt`; opaque 32-byte cryptographically secure random session tokens stored as SHA-256 hashes; cookies marked `HttpOnly`, `SameSite=Lax`, and `Secure` in production. |
| **Database & File Integrity** | Critical | Ephemeral isolated databases for tests; strict connection URL validation; parameter-bound SQL queries across all domain logic. |

### 1.2 Threat Actors

- **Untrusted External Clients**: Public visitors or automated scanners attempting SQL injection, cross-origin request forgery (CSRF), cross-site scripting (XSS), payload flooding, or database fingerprinting.
- **Malicious Shoppers**: Attempting price tampering, negative stock reservations, delivery fee manipulation, or unauthorized order tracking.
- **Privilege Escalation**: Customer accounts or limited staff roles (`inventory`, `orders`) attempting access to administrative settings, reporting, or product cost data.
- **Accidental Test Pollution**: CI/CD or local test runners erroneously targeting a persistent development or production database.

---

## 2. Core Security Mitigations Implemented in R6A

### 2.1 Production Configuration Validation (`lib/config.ts`)
- **HTTPS Enforcement**: In production (`NODE_ENV === "production"`), `SITE_URL` must be a valid bare HTTPS origin. Plain HTTP or malformed URLs are rejected at startup.
- **Strict Allowed Origins**: `ALLOWED_ORIGINS` in production rejects wildcard `*` and insecure HTTP protocols (allowing local HTTP origins only when explicitly configuring local development/testing).
- **PostgreSQL Connection String Validation**: `validateDatabaseUrl` enforces PostgreSQL protocol and hostname. Production always refuses `ALLOW_LOCAL_DB=true`; use the verified disposable E2E harness for local production-mode tests. The production-server config phase additionally requires an application-specific identity, non-placeholder password, strict `sslmode=verify-full`, bounded non-overridable connection options and valid server MFA keyring shape. Offline builds do not connect or require actual runtime secrets. These checks do not certify real database grants, CA deployment or key custody.
- **Credential Hygiene**: Validates that setup-time credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) are not relied upon as persistent runtime configuration.

### 2.2 Strict Environment Isolation (`lib/config.ts`, `lib/db.ts`)
- **E2E Isolation**: When `E2E_ISOLATED === "true"`, the database layer mandates that `DATABASE_URL` is set to `"e2e-isolation-disabled"` and `DATA_DIR` resides within the OS temp directory (`os.tmpdir()`), prefixed with `gram-bazaar-e2e-`, and contains the `.owned-by-e2e-server` token.
- **No Remote Access in Tests**: Any attempt by test runners to supply a remote database connection string immediately throws an error before opening any network socket.
- **Mutation Origin Verification**: `isAllowedMutationOrigin` enforces exact origin matches in production, preventing header forgery via `Host` or `X-Forwarded-*` headers.

### 2.3 Streamed Request-Size Limits (`lib/api/request.ts`)
- **Chunk-by-Chunk Stream Accounting**: Rather than reading entire request bodies into memory before length verification, `readStreamedBody` reads incoming requests chunk by chunk.
- **Immediate Cancellation**: When total received bytes exceed the configured limit (100 KB for general mutations, 3 MB for administrative media), the stream reader immediately calls `reader.cancel()` and throws `PayloadTooLargeError` (HTTP 413).
- **Memory Exhaustion Defense**: Prevents malicious clients from streaming unbounded payloads or exploiting chunked transfer encoding to cause memory exhaustion.

### 2.4 Safe API Error Handling (`lib/api/request.ts`)
- **Zero Information Leakage**: Database syntax errors, connection failures, undefined column/table errors, and deadlock messages are intercepted. Instead of leaking query structure or database internals, the server responds with HTTP 500 and a generic safe message: `"Server configuration or data conflict"`.
- **Unhandled Runtime Exceptions**: Errors such as `TypeError` or `ReferenceError` are mapped to HTTP 500 with a localized, user-safe message (`"Internal server error / সার্ভারে অভ্যন্তরীণ ত্রুটি হয়েছে"`).
- **Accurate HTTP Status Codes**:
  - `400`: Safe domain/client validation failures (e.g. invalid phone number, quantity constraints).
  - `401`: Authentication failures (e.g. invalid email/password).
  - `403`: Role-based access denials ("Forbidden").
  - `404`: Entity not found ("Order not found", "Product not found").
  - `409`: Concurrency conflicts (`CartConflictError`, `ShippingConflictError`, `ShipmentConflictError`, `ContentConflictError`, or unique database constraints).
  - `413`: Payload too large.
  - `415`: Invalid content type.
  - `429`: Rate limit exceeded.
  - `500`: Internal database or runtime errors.

### 2.5 Strong Security Headers & Content Security Policy (`next.config.ts`)
- **Content-Security-Policy (CSP)**:
  - `default-src 'self'`
  - `script-src 'self' 'unsafe-inline'` — **strictly omits `'unsafe-eval'`**.
  - `style-src 'self' 'unsafe-inline'`
  - `img-src 'self' data: blob: https:`
  - `font-src 'self' data:`
  - `connect-src 'self'`
  - `media-src 'self' data: blob:`
  - `object-src 'none'`
  - `base-uri 'self'`
  - `form-action 'self'`
  - `frame-ancestors 'none'`
  - `block-all-mixed-content`
  - `upgrade-insecure-requests` (in production)
- **Framing & MIME Protection**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
- **Referrer Policy**: `Referrer-Policy: strict-origin-when-cross-origin`.
- **Cross-Origin Isolation**: `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`.
- **Cross-Domain Policy**: `X-Permitted-Cross-Domain-Policies: none`.
- **Permissions Policy**: Restricts camera, microphone, geolocation, payment, USB, sensors, and wake lock.
- **HSTS (verified current source)**: `Strict-Transport-Security: max-age=31536000` in production; `includeSubDomains` and `preload` are intentionally **not** enabled before final domain/subdomain approval.

### 2.6 Zod Runtime Compatibility with Restrictive CSP (`lib/zod-config.ts`)
- **Issue**: Zod v4 includes a JIT evaluation probe (`allowsEval`) that invokes `new Function("")` on startup. Under a strict CSP where `'unsafe-eval'` is omitted, this probe triggers browser CSP violation reports (`securitypolicyviolation`) and fails in restricted execution contexts.
- **Resolution**: `lib/zod-config.ts` initializes `z.config({ jitless: true })` at entrypoint load. This short-circuits the eval probe and configures Zod to run purely in interpreter mode, guaranteeing complete compatibility with strict CSPs.

---

## 3. Verification & Test Evidence

- **Unit/API Tests (`tests/r6-security.test.ts`)**: 15 targeted tests covering configuration validation, database isolation, streamed size limits, safe error masking, CSP directives, and Zod jitless execution.
- **Regression Tests**: All pre-existing test suites (R1–R5 commerce, delivery, gallery, inventory, reporting, review corrections) retested and passing.
- **Isolated E2E**: Playwright tests validated against disposable PGlite instances.

---

## 4. Remaining Scope Deferred to R6B

The following items are deferred to R6B (and subsequent releases) and are not part of R6A:
1. Production identity integration / WebAuthn / MFA.
2. Active session revocation UI and audit management.
3. Edge proxy rate-limiting with client-IP trust verification.
4. Automated production database backup and point-in-time recovery tooling.
5. Live third-party provider integrations (couriers, payments, SMS, email).


## R6B follow-on (separate identity boundary)

Privileged userFor() now requires full MFA verification in real production,
including for legacy sessions. The code explicitly denies staff access if the
required encryption key is absent or malformed; a marker-owned disposable
PGlite E2E harness is the only exception for old browser regression flows.
The authenticated-encryption seed, pre-MFA session boundary and recovery
code handling are documented in `docs/R6B_PRIVILEGED_MFA_PLAN.md`.
This does not settle the original CSP `unsafe-inline` deployment risk;
R6A independent deployment security review remains PARTIAL.

## 2026-11-07 CSP deployment review

See [`R6A_CSP_NONCE_REVIEW.md`](R6A_CSP_NONCE_REVIEW.md).
The Next.js 16 App Router requires request-scoped nonces in `proxy.ts`
plus dynamic rendering and a verified browser hydration/navigation gate
if the app is to remove script `unsafe-inline`. The current source retains
`unsafe-inline` without `unsafe-eval`. No proxy/CSP runtime code was changed,
because a nonced deployment has not been independently validated and
an untested removal could break real commerce.
