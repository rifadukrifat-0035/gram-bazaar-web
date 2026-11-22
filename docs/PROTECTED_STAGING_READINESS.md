# Protected Staging Readiness

Date: 2026-11-09 (Asia/Dhaka)

[Current W05 provider decision and trial procedure](W05_NETLIFY_FREE_TRIAL.md)

## Recommendation

**Current zero-cost commercial staging candidate: Netlify Free + an isolated synthetic-only Supabase Free project, subject to exact app compatibility, provider quotas, private project visibility and owner authorization.** The original Vercel Hobby recommendation was superseded after checking commercial-use terms on 2026-11-22.

This is a recommendation only. No Vercel project, deployment, Supabase connection, secret or external resource was created or changed.

## 2026-11-22 commercial-use correction (supersedes the Hobby recommendation)

The earlier Vercel Hobby recommendation below is **not an approved hosting
choice for a revenue-generating Gram Bazaar storefront**. Vercel's current
pricing and Terms of Service restrict Hobby to personal/non-commercial use:
https://vercel.com/pricing and https://vercel.com/legal/terms.
An authenticated non-commercial technical preview may be evaluated separately
against provider terms, but do not turn it into customer-facing COD commerce.
For zero-cash commercial launch, independently evaluate a provider whose free-tier
terms explicitly permit the intended commerce, and prove compatibility with the
current Next.js 16, Node pg, sharp, connection pooling, custom PostgreSQL roles,
TLS verification, protected-preview access and rollback behavior. Cloudflare's
Next.js/Workers PostgreSQL documentation is a research candidate, **not a
compatibility pass**: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
and https://developers.cloudflare.com/workers/tutorials/postgres/.
A paid-only or unverified hosting path is NO-GO under the owner's free-only rule.
No hosting account was provisioned as part of this correction.

## 2026-11-22 zero-cash provider decision and acceptance checklist

**Preferred trial: Netlify Free. Status: RESEARCHED / NOT DEPLOYED / NOT COMPATIBILITY VERIFIED.** Netlify explicitly permits commercial projects on Free and supports Next.js App Router through its OpenNext adapter. Its credit-based Free account has 300 monthly credits, a hard limit, no automatic recharge and site pause when exhausted. Do not upgrade or add a paid payment method. References:
- https://www.netlify.com/blog/introducing-netlify-free-plan/
- https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/
- https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/
- https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/

**Private review:** On credit-based Free, choose private project visibility, verify its preview exposure with an unauthenticated request, and confirm the owner-only access limitation before adding reviewers. Do **not** assume password protection is available on Free. Prefer a separate synthetic-only staging database; if the user's free Supabase quota does not permit it, stop and request an alternative rather than connect staging to production.

### Exact project compatibility gates — before first external deploy

1. Run the existing complete exact-head quality and disposable PostgreSQL jobs after all source edits. Fix new failures before provisioning.
2. Build the unchanged Next.js 16 application using Netlify's currently supported adapter and Node runtime. Confirm the deployed Node APIs (including pg and sharp), SSR/API routes, safe startup validation, and no missing external binaries. Do not add vinext/Workers-specific changes to the Netlify path.
3. Verify external transaction-pooler connectivity, CA hostname verification with `sslmode=verify-full`, custom non-superuser database role, pool max 1, timeouts and least-privilege RLS against a **new synthetic-only** Supabase project. No production data or credentials.
4. Verify Netlify's **private** access control, HTTPS/origin equality, CSP/HSTS decisions, `robots` noindex, log redaction, secret-only environment injection and no runtime migration/backup credentials.
5. Run browser checkout, staff MFA, order review/cancellation, stock race, preview screenshot, accessibility, dependency audits and deterministic rollback against the isolated staging environment. Real payments, real courier calls, email/SMS and real customer traffic must remain disabled.
6. Measure actual credits and free-project quota impact, and rehearse zero-cost account pause/recovery. If the hard limits make customer COD transactions unreliable, keep **production NO-GO** even if staging works.

**Fallback:** Cloudflare Workers Free is a separate compatibility experiment, not an approved replacement. Official Next.js route currently recommends vinext for Next.js 16; the existing Node pg / TLS / image and operator assumptions require independent evidence. Render Free sleeps after inactivity and its own docs say not to use free services for production. Vercel Hobby is non-commercial only.
- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- https://render.com/docs/free
- https://vercel.com/legal/terms

**No external resource creation, provider connection, charge, live migration or production release is authorized by this document.** Owner account access and a separate, exact scoped provisioning approval are required.

## Why this fits the repository

The application is a Next.js 16 App Router application with Node-specific dependencies (`pg`, `sharp`, filesystem use in local-only preview tooling) and a real PostgreSQL production requirement. The production runtime must therefore use Node/server execution for DB-backed routes, not an Edge-only architecture.

Current code enforces:
- HTTPS `SITE_URL`;
- explicit trusted `ALLOWED_ORIGINS`;
- real PostgreSQL `DATABASE_URL`;
- non-superuser/custom DB identity;
- `sslmode=verify-full`;
- production MFA key checks;
- fail-closed startup;
- no local PGlite production fallback.

The current owner-preview is intentionally local/disposable and cannot be used as hosted staging.

## Provider assessment

### Vercel

Current official Vercel pricing lists Hobby at $0/month with Next.js deployment/compute allowances. Vercel's September 2026 deployment-protection change states Vercel Authentication can protect all deployments on every plan, including Hobby. Password Protection is not the free path; it is a paid Pro add-on.

This makes Vercel Authentication a viable access-control candidate for owner-only staging without assuming a paid password-protection feature.

Official references:
- https://vercel.com/pricing
- https://vercel.com/changelog/protect-production-deployments-for-free-on-every-plan
- https://vercel.com/changelog/password-protection-now-costs-20-per-project-per-month-on-pro

### Supabase

Current Supabase Free includes a dedicated Postgres database but does not include automatic backups, and low-activity Free projects may pause. Therefore Free can be considered for protected non-production staging, but should not be treated as production recovery readiness.

Official references:
- https://supabase.com/pricing
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/deployment/going-into-prod

## Compatibility findings and blockers

### 1. Runtime connection mode

Supabase recommends the shared transaction pooler for serverless functions. Vercel is documented by Supabase as an IPv4-incompatible direct-DB environment unless a compatible pooler/add-on is used, so the shared pooler is the practical staging path.

### 2. Application pool size

Current `lib/db.ts` creates a `pg.Pool` with `max: 5`.

Supabase's current serverless guidance recommends creating the client once per warm instance and limiting the application-side pool to 1 connection. Therefore a Vercel/serverless deployment should not be approved until this mismatch is explicitly resolved and regression-tested.

### 3. SSL verification

The application requires `sslmode=verify-full`. Supabase recommends `verify-full` with its CA certificate for strongest verification. Protected staging needs a documented, non-secret method for providing the CA certificate to the Node runtime and proving that `pg` actually verifies the expected host.

### 4. Runtime vs migration connection

Supabase recommends:
- transaction pooler for serverless runtime traffic;
- direct connection for migrations, `pg_dump`, backup and restore.

Do not reuse one connection string blindly for both roles. Migration execution needs a separately controlled operator path. No migration was run during this assessment.

### 5. Database identity

The application's startup validator rejects `postgres`, `supabase_admin`, service-role-style identities and requires a custom non-superuser credential. Protected staging therefore requires a least-privilege custom database role compatible with migrations/runtime requirements. This role has not been created or verified.

### 6. Origin/CSP/host

Before staging:
- choose the exact HTTPS staging origin;
- set `SITE_URL` to that origin;
- include only required origins in `ALLOWED_ORIGINS`;
- preserve current CSP and origin admission;
- do not weaken HSTS/CSP/startup checks;
- keep robots/meta noindex.

### 7. Access control

Use Vercel Authentication if provisioning is approved. Do not claim loopback owner-preview URLs are remotely accessible. Do not substitute an unprotected preview URL.

## Required staging variables — names only

Do not put values in documentation or Git.

Required/expected categories:
- `SITE_URL`
- `ALLOWED_ORIGINS`
- `DATABASE_URL`
- production MFA active key
- optional previous MFA key during controlled rotation
- MFA enrollment code only if the approved operational process requires it

Do not set:
- `ALLOW_LOCAL_DB=true`
- owner-preview flags
- E2E isolation flags
- test admin credentials
- `NODE_TLS_REJECT_UNAUTHORIZED=0`

## Synthetic-data guarantee

Protected staging should start with a new non-production database containing only approved synthetic/demo data. Never clone real customer PII merely for visual review.

## Rollback and recovery

A staging deployment must be revertible to the previous exact Git SHA. Database schema rollback should not rely on destructive reverse migrations; use verified forward fixes or restore from a known non-production snapshot/dump.

## Monitoring/health

Minimum checks:
- `/api/ready` behavior;
- startup refusal on missing/unsafe config;
- login and protected admin path;
- checkout using synthetic data only;
- no third-party provider calls;
- database connection exhaustion/errors;
- deployment logs with no secrets/PII.

## Cost statement

Vercel Hobby and Supabase Free currently offer zero-cost entry paths, but free quotas, pause behavior and protection capabilities are provider-controlled and may change. This assessment does not promise that production can remain free.

## Blocking issues

Protected staging is **not yet provision-ready** until:
1. DB pool/serverless strategy is resolved;
2. custom least-privilege staging DB role is designed;
3. `verify-full` CA handling is proven;
4. migration connection/procedure is separated from runtime;
5. owner authorizes creation of Vercel/Supabase staging resources.

## Safe next action

Prepare/test a source-level staging compatibility patch in a separate engineering task, then obtain explicit owner authorization before creating external resources.
