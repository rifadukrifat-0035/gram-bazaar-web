# W03–W05 — Integrated source operator package

**Source checkpoint:** `0e927a1b7d01ddc722321b89e2960ea85701c39d` on `feat/w03-w05-integrated-source-20261122` (parent of branch: `8c0ad27b85947e39628d639eaf5fe5ac5b7f1846`; accepted W02 ancestor: `0b652d016e384ba565a3e25bfc13cc33e92be082`). **SOURCE_IN_PROGRESS**, not release acceptance. Current CI: https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44972611480. This guide documents source-only steps; it is not a production runbook authorization.

## Independent source execution

Run from a trusted local checkout of this exact branch with Node 24, npm lockfile and disposable Docker PostgreSQL 17 (not Supabase):

```sh
npm ci
node scripts/verify-w03-w05-source.mjs
node --test tests/w03-w05-source.test.mjs
npm test
node scripts/reconcile-legacy.mjs --check
node scripts/verify-backup-postgres.mjs
node scripts/verify-recovery-postgres.mjs
node scripts/verify-staging-roles-postgres.mjs --business
node scripts/verify-staging-tls.mjs
node --import tsx --test tests/staging-compatibility.test.ts
npm run typecheck && npm run lint && npm run build
npm run verify:owner-preview
```

Keep the existing GitHub Actions R6 verification workflow's full checks intact: locked npm and dependency audits, PostgreSQL 17, MFA, owner-preview, build and full desktop/mobile Playwright E2E. Audit failures and skipped cases must be recorded verbatim. None of these commands authorizes a live connection; inspect environment before invoking commands. Do not run the `scripts/migrate.ts --apply` path against any non-disposable target. This package never supplies production credentials or creates owner encryption keys.

## W03 full-project recovery checklist

Scope manifest is `W03_W05_SOURCE_CONTRACT.json`, ten mandatory service domains. The existing AES-256-GCM, SHA-256, negative tests, synthetic key simulation and isolated PostgreSQL restore prove only their named synthetic scope. The public-only `pg_dump` cannot reproduce managed Auth, Storage bytes, Realtime, Vault, extensions or cloud configuration. No real backup is permitted, and `scripts/backup-operator.ts --backup` must continue to refuse.

Future authorized owner operation must first inventory active managed services and current data, apply provider-compatible restore procedures, verify an independently controlled encrypted copy and complete read-back, independently retrieve the appropriate owner key, restore into a separately approved isolated destination, reconcile object bytes against metadata and database counts, validate MFA/session recovery, RLS/roles, transaction paths, and measure real RPO/RTO. Unknown provider API capability or excluded bytes are a stop, not a pass. No values or credentials in Git, chat or CI.

## W04 legacy rehearsal and rollback decision

The existing network-none PostgreSQL 17 harness constructs a known 15-table synthetic legacy approximation from migrations 001–003, preserves rows across additive 004–016 application, proves no migration ledger was silently adopted, tests duplicate and conflicting constraints, integrity, negative drift and restore-to-upgrade. The D9 manifest hashes are immutable; any source or catalog mismatch refuses. Historical 15 tables/88 columns do **not** establish the present live catalog, row counts, actual ledger or full ACL. Before real upgrade: independently verify full-scope recovery, capture authorized current catalog+ledger and data invariants privately, test the exact observed state in isolation and have the owner separately approve live migration. If reconciliation fails, stop writers and preserve the last verified encrypted baseline; do not blindly replay old files or drop existing business rows.

## W05 staging source and owner-only deployment preflight

The checked template requires HTTPS site/origin equality, production mode, transaction pooler, max one connection, a verified CA and sslmode=verify-full, least privilege and protected MFA secret injection. Operator migration and backup credentials must not be in the web runtime. The existing isolated staging TLS, role, RLS and owner-preview tests are source probes, not evidence of hosting ingress or true provider identity. Owner must first approve a separate free, synthetic-only protected project and access controls. Only in that separately authorized environment verify HTTPS/headers/CSP/HSTS/robots, health and non-leaking errors, actual pooler CA and hostname, identity/no-BYPASSRLS, migration role separation, fresh checkout/admin/MFA, rollback to previous immutable release and repeat the full CI suite. Any failure = NO-GO. Never activate checkout/payment/courier or index staging without separate approval.

## Minimum owner-only remaining decisions / actions

1. Approve full recovery inventory, explicit exclusions if any, RPO, RTO, cadence, retention and consistency window; none is assumed.
2. Approve actual key custody, independent off-site ciphertext copy and storage quotas; authorize real export/read-back/isolated restore as separate scoped actions.
3. Separately authorize current legacy read-only catalog/ledger capture and eventually the migration only after full independent restore acceptance.
4. Separately authorize protected synthetic-only hosting, access controls, CA/least-privilege secrets and hosted tests; approve merchant/business facts and a final production release only after all gates close.

**Do not connect live Supabase, Drive, Bitwarden, deploy, provision cloud, spend money, or merge main in this phase.**
