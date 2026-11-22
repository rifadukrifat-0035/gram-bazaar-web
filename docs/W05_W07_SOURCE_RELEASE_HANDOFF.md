# W05–W07 source release handoff (2026-11-22)

**Classification: SOURCE_IN_PROGRESS; production NO-GO.** This file is a conservative verification record, not an authorization to deploy, access production secrets, run migrations or use paid services.

## Starting and source change
- Starting branch: `feat/w03-w05-integrated-source-20261122`; independently compared against `e68900e4d3638fad5e10ac9df66f0321781817c2`: identical (0 ahead, 0 behind) before the new change.
- Added `tests/hosting-release-boundaries.test.ts` in `9a411b4d4ba9bd8b240571e00c7fe5e59bcd3ae5`. It exercises production startup refusal, operator URL isolation, verified TLS mode, serverless pool ceiling, Node API runtime and robots/noindex boundary. This file is included in existing `npm test` glob. Test execution and exact-head CI conclusions **not yet verified**.
- No migration 001–016 edits, third-party credentials, provider operations, production DB access, public staging or main merge were performed in this checkpoint.

## Provider trial decision (not compatibility acceptance)
- **Netlify Free — preferred investigation:** Netlify explicitly allows commercial projects on its Free tier; current Next.js integration documentation covers modern Next.js. Confirm the account's current credit limits, hard-stop behavior, site visibility and Node/Sharp/native build compatibility before approval. Netlify's local Next build or generic docs do **not** establish deployed `pg` TLS, connection pooling, `sharp`, private access, or production security. Sources: https://www.netlify.com/blog/introducing-netlify-free-plan/ and https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/ and https://www.netlify.com/pricing/
- **Cloudflare Workers Free — research fallback only:** The current Cloudflare Next.js guidance prefers vinext for new deployments; workerd and native Node have differences and Free size/CPU restrictions. Do not assume existing native Node `pg`, TLS CA, `sharp` or Next.js server behavior will survive adapter migration. Sources: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/ and https://developers.cloudflare.com/workers/platform/limits/
- No site/protected-preview is provisioned; owner authorization and a synthetic-only Supabase project are prerequisites. No paid plan or payment method.

## Release gates (independent of historical R6/R7 successes)

| Gate | Source state | Acceptance blocker |
| --- | --- | --- |
| A — engineering | SOURCE_IN_PROGRESS | Fresh exact-head `quality` and `disposable-postgres` conclusions and test counts; npm audits, TypeScript, lint, build, full desktop/mobile Playwright, native PostgreSQL 17, synthetic recovery, migration rehearsal, MFA, security, accessibility and no secret/migration diffs must be inspected. Historical green runs are not evidence for new HEAD. |
| B — merchant | OWNER_PENDING | Final catalogue and 5L oil packaging, measured gross weight, verified rights/photos and claims, pricing and unit semantics, measured sellable stock, courier charges, COD settlement, business identity, support contact, privacy, returns and delivery policies. Unknown data must remain draft/non-orderable. |
| C — infrastructure | BLOCKED_EXTERNAL | Owner-selected free commercial hosting, private noindex staging, isolated synthetic-only DB, least-privilege role, Supabase transaction-pooler effective TLS hostname/CA, real deployed Node/`pg`/`sharp`, retries, observability, quota failure, incident rollback and tested complete-project encrypted offsite recovery with key custody. |
| Production | NO-GO | A+B+C and explicit owner sign-off, including live restore and legacy preservation evidence before destructive actions. |

## Owner dependency order
1. Approve scope/data-loss tolerance and downtime tolerance (RPO/RTO), backup cadence/retention, all service domains, encrypted copy and key custody. Approve actual backup and independent restore **separately**.
2. Review legacy live catalog/migration history only under separately scoped read-only approval; do not apply a migration until recoverability and synthetic rehearsal are proven and an explicit change is authorized.
3. Approve actual merchant catalogue, origin claims, authentic media usage rights, stock, package/unit-price, weight, delivery/return fees, COD and merchant support/policy texts.
4. Choose a genuinely free commercial hosting/provider account and separately authorize private protected staging with synthetic-only data; verify quotas, site visibility, runtime/DB TLS/RLS and rollback under real provider.
5. Review exact release SHA evidence and all owner/business/infrastructure gates; make separate production GO/NO-GO decision.

**Never change production, activate live courier/payment, publish staging, spend money or merge main based on this document.**
