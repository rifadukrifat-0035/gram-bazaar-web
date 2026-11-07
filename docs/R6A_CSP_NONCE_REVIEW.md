# R6A — Request-scoped CSP reconciliation

## Current implementation — 2026-11-07

The recovered local R6A nonce implementation was reviewed against newer remote
source `fac87a96` and adapted on a separate reconciliation branch. `proxy.ts`
generates 24 random nonce bytes per request and overrides client-supplied nonce
and CSP request headers. Next.js receives the matching request policy, while
the response carries the same enforced policy and `private, no-store`.
`app/layout.tsx` explicitly renders dynamically, including not-found documents,
and derives initial Bengali/English language from the proxy's trusted path header.
Existing client language switching remains supported.

Pages use nonce + strict-dynamic scripts without production unsafe-eval or
script unsafe-inline. A script-denying static/API fallback replaces the old
catch-all inline policy; there is one effective policy on HTML responses.
All schema entry points use the existing newer `zod-config.ts` jitless wrapper.
Styles use nonce-bearing style elements, while **style-src-attr unsafe-inline**
is retained narrowly for existing React/CSS property attributes. This is not
a claim that every unsafe directive has been removed. Same-origin fonts, CMS
HTTPS images, local media, blob previews and the remote COOP/CORP/permissions
headers remain supported. Only the Next development server allows unsafe-eval
and WebSocket connections for HMR.

HSTS requires production mode plus a configured non-placeholder HTTPS domain;
HTTP, unknown domains, local/CI/E2E instances receive no HSTS. Existing mixed-content defenses remain: block-all-mixed-content and upgrade-insecure-requests for the configured approved HTTPS runtime. Local HTTP previews are not upgraded. Subdomains and
preload remain omitted.

Focused browser proof exercises real hydration/add-to-bag, distinct response
nonces, framework inline-script nonces, no unexpected CSP events and an
unnonced script inserted into response HTML that the parser/browser blocks.
The separate newer MFA enrollment/recovery/replay browser flow also passes
under the nonce policy. Complete current counts belong in R6_PROGRESS.md.

**Still open:** independently approved private staging HTTPS/proxy/header/cache
behavior, load/performance evidence and external security review. Nonces require
request-time rendering; do not place HTML/RSC into a shared nonce-reusing cache.
No production deployment or real key/database operation took place.

---

## Historical review before reconciliation (superseded source snapshot)

# R6A — CSP / Next.js 16 Nonce Deployment Review (No Behavior Change)

**Review status: PARTIAL.** Source audited against Next.js 16 App Router
guidance as of 2026-11-07. No proxy, CSP, security-header, rendering,
hosting or production behavior has been changed by this document.

## Current source, not historical design claims

`next.config.ts` currently sets:
- `script-src 'self' 'unsafe-inline'` and deliberately **no**
  `unsafe-eval`.
- `style-src 'self' 'unsafe-inline'`, `connect-src 'self'`,
  `object-src 'none'`, `frame-ancestors 'none'`,
  `base-uri 'self'`, and security-related headers.
- Production HSTS `max-age=31536000` only. It does **not** include
  subdomains or preload while the merchant's final domain is unapproved.
  The original R6A report contained an outdated stronger HSTS claim,
  corrected in `R6A_SECURITY_FOUNDATION.md`.

Inline script allowance is an XSS defense-in-depth limitation. It must not
be characterized as strict nonce-based CSP or as resolved by Zod `jitless`
alone. External third-party scripts/providers remain disabled.

## Next.js 16 option: request-bound CSP nonce

Current official Next.js documentation describes generating a cryptographically
unpredictable per-request nonce inside **`proxy.ts`** (the Next.js 16
replacement for Middleware), attaching the same nonce to the incoming CSP
request header and outgoing CSP response header. On dynamically rendered
pages, Next.js extracts the nonce and applies it to framework scripts,
inline runtime scripts, and scripted components.

References:
- https://nextjs.org/docs/app/guides/content-security-policy
- https://nextjs.org/docs/app/getting-started/proxy

A safe later implementation must deliberately reconcile the current
`next.config.ts` catch-all CSP with the proxy-generated CSP; sending
two conflicting enforcement policies or applying nonce only to the response
could break hydration. Static routes, prefetch and assets need an explicit
matcher decision. App-specific nonce use in hand-authored scripts must be
reviewed. The app root locale page is currently marked dynamic, but the
entire route/layout tree must be checked before deployment.

## Required isolated verification BEFORE replacing unsafe-inline

1. Verify nonce differs on separate HTML responses and the browser's
   loaded framework/inline script tags carry the correct request nonce.
2. Confirm strict CSP actually blocks an injected *un-nonced* inline script
   in an owned disposable test without creating an injection in production.
3. Validate initial load, React hydration, client-side navigation,
   Bengali/English language switch, cart, checkout, login, MFA enrollment,
   account export, admin settings, product galleries and dialogs.
4. Verify CSP is enforced on locale routes and admin routes but does not
   inadvertently block Next.js static files, fonts, legitimate image blobs,
   prefetch/streaming, E2E own-loopback requests or accessibility controls.
5. Verify no `unsafe-eval` is added in production and inspect console CSP
   violations on desktop/mobile. Review report-only rollout if supported
   by the selected hosting environment.
6. Measure request-time rendering and CDN caching effects. Nonces can force
   per-request dynamic rendering and increase server load, which is
   significant for a constrained/free hosting plan.
7. Confirm reverse-proxy header precedence, HTTPS, HSTS and deployment
   cache behavior on an independently reviewed private staging host.
8. Preserve existing noindex/robots disallow; do not enable live analytics,
   messaging or payment scripts simply to pass CSP tests.

## Alternatives and explicit non-decisions

Next.js describes an **experimental** build-time SRI/hash approach but
documents limits for dynamically generated scripts. It is not an automatic
replacement for tested nonces. Removing `unsafe-inline` in `next.config.ts`
without a proxy and browser proof is unsafe; equally, leaving it on is an
open risk to include in the final security review.

**Gate:** PARTIAL / staging approval needed. No runtime code, user accounts,
customer data or deployed service was modified. Independent CSP review and
real browser/staging tests remain prerequisites to production sign-off.
