# W05 protected staging trial

**Decision:** Netlify credit-based Free is the leading candidate for a separately authorized, owner-only synthetic trial. Hosted acceptance is BLOCKED_EXTERNAL. Production remains NO-GO.

## Provider compatibility

| Requirement | Netlify credit-based Free | Cloudflare Workers Free |
| --- | --- | --- |
| Commercial eligibility | Netlify explicitly permits commercial projects on Free. Confirm the actual team is on the credit-based plan. The repository is private and personally owned. Netlify documents personal private repository connections, with separate restrictions for organization repositories and contributor-triggered deploys. | Workers Free is documented. Commercial terms for this storefront remain unconfirmed. |
| Next.js 16 and React 19 | OpenNext documents App Router, SSR, route handlers, streaming, and Image CDN. Use the locked Next/React versions and Node 24 for the build and Functions. Verify that the generated Node proxy preserves the CSP nonce during hydration. | Next.js adapters run on workerd. Exact Next 16/React 19, proxy behavior, package size, and CPU budget are gates. |
| PostgreSQL and sessions | Node supports `pg` and native TLS. Use Supavisor transaction mode with an unnamed-query path, one connection per warm worker, and verify-full with the approved CA and effective pooler hostname. Database-backed sessions and MFA must survive worker replacement. Verify these on the deployed runtime. | Hyperdrive supports `pg` with Node compatibility. Its proxy and origin TLS configuration would need independent review against Gram Bazaar's existing trust and role boundary. |
| Native upload and optimization | The app processes uploads using Linux `sharp` and stores results in PostgreSQL. The 3 MB JSON request ceiling fits the documented 6 MB buffered ceiling, including margin against the effective 4.5 MB binary limit. Probe the native upload separately from Netlify Image CDN. | Native `sharp` execution in workerd remains a provider blocker. Cloudflare image transformation alone cannot verify the authenticated upload, metadata stripping, and storage pipeline. |
| Variables | Use a dedicated trusted site and deploy context with fresh synthetic values. Free lacks Functions-only scope. Build/runtime secret separation is a provider blocker if required by the owner. Confirm runtime propagation and actual environment-size limits. | Worker secrets and bindings are available. Review per-environment isolation and package/runtime constraints before reconsidering. |
| Private access | Free private production and preview visibility is available to the team owner only. Shared-password and multi-reviewer protection are unavailable on this plan. Verify every reachable route and deploy URL as an unauthenticated visitor. | Access can cover production and preview URLs. Confirm actual Zero Trust account entitlement and verify all aliases before a trial. |
| Runtime and limits | Serverless Functions may start cold. Measure cold and warm SSR, readiness, TLS and checkout. The 300 monthly credits cover compute, requests, bandwidth and production deploys together. Free pauses project usage at exhaustion and has no automatic recharge. | 100,000 Worker requests/day, 10 ms CPU/invocation, 128 MB memory, and 100,000 Hyperdrive statements/day on Free. Verify quota failure and resource use with exact packaging before selection. |
| Rollback and diagnostics | Preserve a compatible prior atomic deploy. Netlify documents credit-free production rollback and dashboard function logs with plan-dependent retention. Verify exact retention, visibility and redacted diagnostics. | Versions/rollbacks and Workers Logs are available. Confirm account-level retention and rollback with the actual deployment bindings. |

Provider references: [Netlify commercial use](https://www.netlify.com/blog/introducing-netlify-free-plan/), [Git repository support](https://docs.netlify.com/build/git-workflows/overview/), [Next.js integration](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), [Functions configuration](https://docs.netlify.com/build/functions/configuration/), [Functions environment](https://docs.netlify.com/build/functions/environment-variables/), [Project protection](https://docs.netlify.com/deploy/protect-deploys/), [credit rates](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/), [billing and rollback](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/), [deploy management](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/), [function logs](https://docs.netlify.com/build/functions/logs/), [sharp](https://sharp.pixelplumbing.com/install/).

Fallback references: [Cloudflare Next.js](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/), [Node compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/), [Worker limits](https://developers.cloudflare.com/workers/platform/limits/), [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/), [Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Worker rollback](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/), [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).

## Reproduce locally

Use Node 24 and run `npm ci` in the root Next.js application. For an offline
adapter build, use a clean copy with Netlify CLI `27.20.1` and
`@netlify/plugin-nextjs@5.16.8` installed as local tooling. In the copy set
`[build]` with `command = "npm run build"` and `publish = ".next"`, and
`[[plugins]]` with `package = "@netlify/plugin-nextjs"` in `netlify.toml`.
Run `netlify build --offline` with an empty environment apart from normal
local tool settings and without linking a Netlify project. Inspect the
generated function as well as the Next API trace.

The offline adapter retry with Deno 2.4.2 produced a 36 MB Node function ZIP
and a 1.8 MB Edge bundle. Netlify's remote Edge type lookup was unavailable.
The generated Edge wrapper passed local CSP nonce propagation and API
exclusion probes. The extracted Node ZIP loaded `pg` and native `sharp`,
processed a PNG, served a no-index SSR fallback, refused a foreign origin
and unsafe runtime configuration, and returned 503 readiness for an
unavailable database. The function probe used a loopback-only Blobs fixture.
The ZIP contained all 16 migration files and no environment files or keys.

Use `node scripts/verify-r6-startup.mjs` against an isolated Next production
build and `node scripts/verify-staging-tls.mjs` for the synthetic TLS checks.
Use `node scripts/verify-staging-roles-postgres.mjs` for the disposable role
and warm-pool checks. An additional disposable PostgreSQL 17 handshake with
the application pool options verified TLS and refused a mismatched hostname
and an untrusted CA. Hosted acceptance requires a separately approved
deployment and account-level protection checks.

## Owner-authorized setup and acceptance

1. Confirm owner-only access satisfies the trial, confirm the Free entitlement, and approve a separate synthetic-only project. Set private production and preview visibility before a first deploy. Use the root Next.js application with `npm run build`, Node 24 for build and `AWS_LAMBDA_JS_RUNTIME=nodejs24.x` in provider settings. Record the actual adapter version and source SHA. Disable automatic deployment from untrusted branches and PRs.
2. Provision an isolated Supabase Free project with synthetic data only. Use the [staging operator handoff](STAGING_OPERATOR_HANDOFF.md), [runtime connection instructions](STAGING_CONNECTION_SECURITY.md) and [scoped role procedure](STAGING_CONNECTION_SECURITY.md#migration--recovery-identity). Apply the existing migration and grants procedure from the operator environment. Use a unique least-privilege runtime role with RLS, pool maximum 1 per instance, and separate credentials for migration and backup. Verify the actual pooler CA and hostname before any connection. [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres).
3. Set the names in [the staging environment template](../.env.staging.example) using fresh synthetic project values. Set the exact HTTPS site origin and same-origin mutation allowlist. Keep operator URLs, production values, debug overrides, build dumps, and live courier/payment keys out of site variables. Because Free build jobs can see the site's variables, use trusted source and build hooks only. If separate runtime-only scope is mandatory, stop the trial.
4. In a signed-out browser, check the primary URL, permalinks, branch and preview URLs, API endpoints, media, static assets and any image CDN route. Require provider authentication before any protected content. Review crawler exclusion separately. Verify authenticated pages hydrate with a nonce, cookies remain Secure/HttpOnly, foreign origins are denied, and build/function logs contain no DSN, cookies, keys, provider responses or personal data.
5. Use the [disposable business verifier](../scripts/verify-runtime-business.ts) as the reference for synthetic catalogue, stock, shipping settings and owner creation. The authorized synthetic-project operator seeds through the separate operator connection and inserts a synthetic owner with an application scrypt hash generated from a new password. Keep that password in owner custody. Create a synthetic customer through the normal application registration form. The disposable verifier itself refuses persistent targets. Use app sessions and MFA with fresh enrollment and recovery material. Exercise login, MFA replay rejection, checkout, inventory contention, invalid and valid image uploads, and session continuity after a fresh worker. Keep courier in manual/mock mode and use synthetic COD.
6. Run authenticated `GET /api/health` and `GET /api/ready`. Require boolean-only responses. Readiness must return 503 on database, role or schema failure even when liveness remains healthy. Measure cold/warm latency, pooler client counts and each credit dimension with bounded synthetic use. Validate a failed/retried checkout by checking its persisted outcome before retrying. Disable scheduled probes that would mask Free project pauses.
7. On exposure or quota exhaustion, stop traffic and builds, preserve redacted evidence, and revoke affected synthetic credentials and sessions if needed. Re-publish a prior private deploy only if its schema, variables and access controls are compatible. Repeat signed-out URL checks, TLS/readiness, checkout and MFA. Rollback changes deploy artifacts only. Recovering database state uses a separately approved restore procedure.

### Startup diagnostics

If an API request is rejected before routing, the Node function writes at most
one log event per validation category and warm worker. The event contains only
`startup.config_rejected` and one of these fixed category identifiers; the
public response remains the generic configuration error:

| Category | Netlify setting names to inspect |
| --- | --- |
| `runtime.mode` | `NODE_ENV` |
| `runtime.override` | `OWNER_PREVIEW`, `DATA_DIR`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NODE_TLS_REJECT_UNAUTHORIZED`, `R6_MFA_BROWSER_TEST`, `MIGRATION_DATABASE_URL`, `BACKUP_DATABASE_URL`, `ALLOW_LOCAL_DB`, `E2E_ISOLATED` |
| `origin.site` | `SITE_URL` |
| `origin.allowlist` | `ALLOWED_ORIGINS` |
| `database.url` | `DATABASE_URL` |
| `database.pool` | `DATABASE_RUNTIME_MODE`, `DATABASE_POOL_MAX`, `DATABASE_CONNECT_TIMEOUT_MS`, `DATABASE_QUERY_TIMEOUT_MS`, `DATABASE_IDLE_TIMEOUT_MS` |
| `database.ca` | `DATABASE_CA_CERT` |
| `public.secret` | any `NEXT_PUBLIC_*` name containing `SECRET`, `PASSWORD`, `TOKEN`, `PRIVATE`, `DATABASE`, `MFA`, or `SUPABASE` |
| `mfa.keyring` | `MFA_ENCRYPTION_KEY`, `MFA_PREVIOUS_ENCRYPTION_KEY` |
| `mfa.enrollment` | `MFA_ENROLLMENT_CODE` |
| `internal.validation` | source/runtime defect; do not change secrets to bypass it |

Only operators with Netlify site log access can read this event. It never
contains a variable value, database hostname, certificate, key, URL, error
message or stack. Do not send setting values through tickets or chat.

## Capacity bounds

At 15 credits per published production deploy, 20 credits per GB, 10 credits per GB-hour, and 2 credits per 10,000 web requests, the single-dimension ceilings are 20 deploys, 15 GB, 30 GB-hours or 1.5 million requests per month. These draw from the same 300 credits. Preview deploys are unmetered as deploy events and their traffic and compute still count. Four staging production deploys, 2 GB bandwidth, 2 GB-hours and 50,000 requests would consume about 130 credits before other usage. These are quota calculations. Hosted throughput and cold starts require measurement. Free Supabase adds a 500 MB database limit and potential pause after a week of inactivity. [Netlify credit rates](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/), [Supabase Free limits](https://supabase.com/pricing).
