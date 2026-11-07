# R6C — Supabase Backup, RLS and Restore Readiness (No Connection Made)

**Status: BLOCKED for provider-specific verification.** Research and this checklist
are non-destructive. No login, project linkage, backup, export, query,
migration, role modification, restore, or billing action was performed on
Supabase or any persistent database.

## Provider capabilities and plan guardrail (verified 2026-11-07)

Supabase's official backup guide says daily dashboard-accessible backups
are included for Pro/Team/Enterprise, **not as a Free-plan entitlement**.
A November 4, 2026 provider FAQ says Supabase is currently taking up to
seven daily backups for Free projects that may become accessible after a
paid upgrade, but explicitly warns this could change. Do not treat those
provider-side copies as a Free-plan recovery guarantee or depend on an
upgrade to recover business data. On Free, establish separately verified,
encrypted manual/off-site logical backups (e.g. CLI `supabase db dump`).
PITR is an add-on; **never upgrade or enable it without owner authorization.**

Sources:
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/kb/troubleshooting/will-backups-be-accessible-from-the-dashboard-immediately-after-upgrading-to-a-paid-plan-hXY4rs
- https://supabase.com/kb/faqs/platform/free-plan-backups
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/guides/database/postgres/row-level-security

## 1. Owner decision and inventory: no connection yet

1. Obtain explicit approval identifying *which* Supabase project may be
   inspected, a disposable **sanitized** restore target, maintenance window,
   named operator, budget ceiling of zero unless revised and revocation plan.
2. Independently verify the actual current project plan and backup entitlement.
   Do not assume the earlier Free plan status is still current.
3. Inventory the database size and schemas, custom roles and grants, RLS
   policies, custom auth/storage triggers, extensions, extensions' ownership,
   replication slots, data types, private customer data and object storage.
4. Agree on a merchant-approved RPO (maximum permitted loss) and RTO
   (maximum permitted recovery downtime). Neither target is yet approved.
5. Decide the encrypted/off-site backup retention schedule, who holds the
   encryption key, who can restore, and when copies must be deleted under
   the future privacy policy. Do not write credentials into chat, logs or Git.

## 2. Connection and export procedure — AUTHORIZED FUTURE OPERATOR ONLY

The approved operator must obtain credentials via provider secret storage.
Supabase's CLI guide distinguishes direct IPv6 connections from the
session-pooler fallback. Verify the chosen route is supported in the actual
environment before any attempt; never assume an existing connection URL.

The provider's **illustrative** logical migration workflow separates roles,
schema and data, e.g. `supabase db dump --role-only`, `supabase db dump`,
then `supabase db dump --data-only --use-copy`; exact flags and schema
selection must be reviewed against current provider documentation.
Never run these against the owner's project in this development task.

A database logical dump does **not** contain Supabase Storage API object
contents; database backup includes storage metadata only. Include a separate,
approved object-storage backup and verification plan if the business uses
Supabase Storage. Auth, storage, realtime managed objects and custom
roles/passwords may require provider-specific special handling.

## 3. Disposable restore and integrity evidence

1. Take a reproducible schema/data/roles manifest with checksums in protected
   offline storage; redact all URLs/PII from CI logs.
2. Restore into an owner-approved isolated *disposable* project/instance
   with separate identity and no live mail/payment/courier integration.
   Avoid replicating identifiable customer data unless specifically approved
   and protected; prefer masked fixtures.
3. Record `schema_migrations` filenames and SHA-256 ledger; confirm
   migration idempotence, checksum rejection, advisory locking, and additive
   migration 011 (MFA) / 012 (privacy requests).
4. Verify users, sessions, categories/products, orders, stock reservations,
   payments, privacy queue, MFA encrypted blobs and recovery-code *counts*
   without printing secrets. Check foreign keys, RLS and expected aggregations.
5. Test queries under the **actual intended runtime database role**, not only
   `postgres` or a privileged service role. In Supabase, `service_role`
   bypasses RLS; disabled grants and RLS policy behavior require separate
   checks for `anon`, `authenticated`, and the direct application role.
6. Verify no public Data API exposure of app-private MFA/password/payment/
   procurement tables. Enabling RLS alone is insufficient if table grants
   and policies are incorrectly configured.
7. Measure true restore duration and define the recovery cutover/rollback
   decision. Do not infer a real Supabase restore from local Docker
   `pg_dump`/`pg_restore` success.

## 4. Emergency action gates

- Do not restore **over** the live database as a test. Provider restoration may
  temporarily make a project inaccessible, and restoration to an earlier
  point discards newer state. Require explicit outage and data-loss approval.
- Preserve the business's latest state before any irreversible restore;
  favor a newly provisioned disposable destination.
- If auth/permissions, key management, RPO/RTO or encryption verification
  fails, mark the release **BLOCKED** and leave live systems untouched.
- After a separately approved rollout: check transactional checkout, COD,
  inventory, privacy access, MFA staff onboarding and backup health before
  authorizing real transactions.

## Verified scope vs required future proof

**Verified by GitHub CI:** disposable network-disabled PostgreSQL 17, synthetic
schema ledger upgrade/concurrent migrations/rollback and actual local
dump/restore; no Supabase service involved.

**Not verified:** Supabase Free-plan backup automation, application role grants
and RLS under real Supabase, protected restoration of object storage, actual
provider restore, recovery objectives, live MFA secret provisioning and
production migration. These require authorization, infrastructure and
independent operational sign-off.
