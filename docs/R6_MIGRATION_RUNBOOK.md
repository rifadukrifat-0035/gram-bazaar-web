# R6C migration-only maintenance

This is a maintenance tool, not application startup or permission to migrate a
live database. Production, persistent Supabase and legacy adoption require a
separate approved change window, verified recoverable backup and reviewed role.
Do not run the demo setup script against PostgreSQL.

- `node --import tsx scripts/migrate.ts --plan` reads the twelve checked-in SQL
  sources and reports SHA-256 checksums. It never connects, even if database
  variables are inherited. It does not seed products or provision an owner.
- `--status` requires an explicitly supplied `MIGRATION_DATABASE_URL`. It reads
  the journal without creating one. Unknown/newer history or checksum mismatch
  fails closed. `DATABASE_URL` is never adopted by this command.
- `--apply --approval-ref=CHANGE-1234` additionally requires the approved
  maintenance reference. This syntax is an operator guard, not authorization
  verification. A pre-ledger database also requires reviewed `--adopt-legacy`.
  Supply the maintenance secret through the approved host secret mechanism,
  never a command argument, shell history, committed file or public binding.

The maintenance pool has one connection, a five-second connection timeout and
five-minute query timeout. The existing shared advisory lock and per-migration
transactions remain: SQL and its journal entry succeed together. Current SQL
files are unchanged. Duplicate versions and known nontransactional operations
are rejected; this conservative check is not a complete SQL parser. A future
nontransactional operation requires a separately reviewed procedure. Do not run
mixed-version migrators concurrently. Never edit previously applied SQL to
repair a mismatch, delete the ledger, or automatically reverse a migration.

Before a real window: approve target identity and role/grants/TLS, record source
SHA and backup manifest, stop conflicting maintenance, rehearse that exact
upgrade on an authorized disposable clone and approve rollback/forward-fix.
Afterward verify status, application smoke and recovery evidence without
publishing secrets or customer rows. Runtime migration permission should not
be granted to the ordinary application role.

Actual local evidence: the native network-disabled PostgreSQL 17 fixture
executes the real CLI status, refuses unapproved legacy adoption before journal
creation, then explicitly adopts the synthetic legacy fixture. Repeat/concurrent
application, unknown history, checksum mismatch and failed-DDL rollback pass.
No provider or persistent database has been migrated.
