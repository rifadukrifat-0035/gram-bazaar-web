# R6C — Migration safety (partial)

## Implemented on a feature branch

The migration runner now creates an additive `schema_migrations` ledger and
stores each SQL file's SHA-256 checksum. A previously recorded migration is
skipped on the next initialization; edits to an already-applied migration fail
closed before being replayed. Each new migration plus its ledger entry is
committed as one transaction. Existing original migration files remain intact.

## Compatibility and operational limits

On the first deployment with the ledger, existing `001`–`010` migrations are
replayed once, relying on their historically idempotent definitions, then marked
as applied. **Do not run this upgrade against an existing development or real
production database without the owner's explicit permission and a verified
restorable backup.**

R6C now uses PostgreSQL transaction-scoped advisory locking for both ledger
bootstrap and per-file migration checksum checks. The network-disabled
PostgreSQL 17 test executes repeat and simultaneous `initialize()` calls,
rejects changed checksums, and verifies a deliberately rolled-back DDL
transaction. These are reproducible *offline fixture* checks, not deployment
approval. Use a single controlled writer for a real migration window anyway.

No existing business database or Supabase project was modified as part of this
change. A separate real PostgreSQL 17 server inside an owned network-disabled,
tmpfs-backed Docker container was populated with synthetic *legacy* users,
products, orders and sessions. Upgrading and replaying the checksum ledger,
running concurrent migrations, failing a DDL transaction, and performing real
`pg_dump`/`pg_restore` into a second disposable database all passed.
Evidence: https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42255370104
(disposable-postgres job, source SHA `7f20eb6`).

This verifies PostgreSQL compatibility for the synthetic fixtures only. It is
not evidence of a Supabase clone restore, the production application's actual
database role/privileges, retention or recovery-time objectives. Rollback is
forward-only by default: retain the checksum ledger and business tables, and
roll back compatible application code rather than deleting data.

## Remaining R6C release gates

- On an owner-authorized **disposable Supabase clone**, verify the real
  application role, RLS policies, permissions and the first upgrade from its
  pre-ledger state without leaking or modifying business data.
- Independently verify backup retention, provider restore, selected recovery
  point/time objectives and complete table/row/foreign-key integrity checks.
- Review application backward compatibility and forward rollback using
  production-like *sanitized* fixtures.
- Obtain explicit owner approval and a restorable backup before any connection
  to or migration of persistent business data.
