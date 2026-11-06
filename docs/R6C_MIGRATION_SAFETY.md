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
restorable backup.** Review actual PostgreSQL behavior on a disposable
database copy first. Run only one migration worker at a time; this first
implementation does not include a cross-process migration lock.

No real database or Supabase project was modified as part of this change.
A successful PGlite test does **not** establish live PostgreSQL compatibility.
Rollback is forward-only by default: retain the checksum ledger and customer
tables, and roll back compatible application code rather than deleting data.

## Remaining R6C release gates

- Verify first upgrade and repeat upgrade against a disposable real PostgreSQL
  database clone with the intended database role, RLS and privileges.
- Add independently tested backup, restore and recoverability runbooks using
  the selected hosting provider; restore into a disposable instance and compare
  counts and referential checks.
- Test partial migration failure, concurrent migrators, and rollback
  forward-compatibility with production-like data.
- Obtain explicit owner approval before connecting to or migrating any
  persistent business database.
