# W05–W07 source release handoff (2026-11-22)

**W05 engineering SOURCE_VERIFIED at `4cdcd4a90390cb4cd76e120021a6618041a3aaae`. Production NO-GO.** This file is a conservative verification record, not an authorization to deploy, access production secrets, run migrations or use paid services.

## Master Execution 2/3

The starting branch was `feat/w03-w05-integrated-source-20261122` at
`86e4cc8a0cd3c624cfca51870be9b3f8f240c5e6`. Both required jobs passed with no
skipped steps in [baseline run 45011352218](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45011352218).
The W03 recovery changes and concurrent disposable checkout fixture correction
are ancestors of this implementation.

W05 adds explicit migration SQL tracing for the Node API and handles the
idle `pg.Pool` disconnect event without logging the driver error. The generated
API trace and an actual disposable PostgreSQL idle-backend replacement are
checked by CI. See the [Netlify Free trial](W05_NETLIFY_FREE_TRIAL.md) for
current plan terms, deploy procedure, capacity and external acceptance gates.
The exact-SHA [quality](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45016607274/job/137190191312) and
[disposable-postgres](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/45016607274/job/137190191559) jobs passed.
The trial document records the local adapter and native PostgreSQL evidence.

## Release gates (independent of historical R6/R7 successes)

| Gate | Source state | Acceptance blocker |
| --- | --- | --- |
| A — engineering | SOURCE_VERIFIED for the W05 source revision above | Repeat exact-release-SHA verification for W06/W07 and complete manual accessibility/device acceptance. |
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
