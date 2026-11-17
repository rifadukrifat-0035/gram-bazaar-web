# Step 3.2D.9 — recovery acceptance contract

This is executable **synthetic** evidence, never a claim of real recovery readiness.
`lib/recovery-evidence.ts` compares evidence to an independently selected reference;
successful comparison always returns `realRecoveryReady: false`. It cannot attest
provenance, freshness, authorization or actual archive completeness on its own.
Neither a matching hash nor an encrypted filename is a recovery acceptance signal.

## Executable coverage

Run from the repository root, with locked Node dependencies and an existing local
`postgres:17-bookworm` image:

```sh
node scripts/reconcile-legacy.mjs --check
node --import tsx --test tests/recovery-reconciliation.test.ts
node scripts/verify-recovery-postgres.mjs
node scripts/verify-backup-postgres.mjs
node --import tsx --test tests/backup-policy.test.ts tests/backup-transport.test.ts tests/r6-backup-file.test.ts
```

The new runner owns a unique container, fixed local Docker socket, no published
ports, network none, PostgreSQL data/tmp on tmpfs, read-only source mounts and an
explicit environment without inherited credentials. The child additionally verifies
PostgreSQL 17, PID 1, loopback-only interface inventory and tmpfs data mount. It uses
fixed Unix-socket database names. Caller URLs, database names, migration flags and
credential inputs are unsupported. Cleanup removes only the created container;
cleanup failure fails the run. No setup/initialize/ledger-adoption path is invoked.

| Acceptance group | Executable evidence |
| --- | --- |
| Source target | Executes all 16 migrations, pins checksums, 23-table inventory, all RLS/no policies/no user triggers, no ledger. Default test compares generated catalog with committed manifest. |
| Legacy-shaped public archive | Synthetic 001–003 fixture, 15 tables/22 indexes/nine FKs; pg_dump custom/public and single-transaction pg_restore into a different empty database. Fixture columns are migration-era examples, not verified legacy definitions. |
| Structure and rows | Exact column/PK/FK/unique/check/index/RLS/owner/effective ACL/default privilege catalog comparison and complete synthetic order/inventory/product snapshots. Duplicate PK/email, bad FK and invalid stock/rating inserts fail. |
| Deny access | SELECT and DELETE on every restored table fail for anon, authenticated and a generic PUBLIC member. An independent temporary grant demonstrates RLS still exposes zero orders. |
| Full target archive | A second custom/public export of the upgraded 23-table fixture restores into another empty database; exact target catalog and upgraded synthetic snapshots match. |
| Dry-run | Apply 004–016 to restored synthetic legacy, preserve every old product/order/inventory field, validate joined FK invariants, verify 013 marks a delivered order legacy, still no ledger. |
| Scope/version mismatch | A table-only archive fails single-transaction restoration for missing dependencies and cannot match full scope; pre-upgrade and missing-gallery catalogs, wrong evidence version, changed/missing migration hashes and wrong declared scope are refused. |
| Privilege mismatch | Change actual restored/source-fixture owner or grants and require evidence rejection. Never suppress owner/ACL restoration with no-owner/no-acl as a readiness shortcut. |
| Missing extension | An isolated hstore fixture stores a column type outside public. Public-only archive restoration fails atomically when the destination lacks that extension. hstore is a synthetic counterexample, not a claimed app dependency. |
| Conflicting migration | Synthetic duplicate active courier bookings cause migration015 rejection, preserving both records. No demotion/deletion or applied marker is fabricated. |
| Archive integrity | Real synthetic dump sealed/authenticated with ephemeral test bytes, exact hash comparison; corruption and truncation rejected with no plaintext scratch. Existing backup suite additionally tests wrong key/checksum, modified headers/tags, RLS-incomplete reader failure, read-only dump and managed/custom schema exclusion. |

The synthetic source remains distinct from every restore destination. The original
fixture row snapshot is compared after export/restore; no restore command selects
the source. Empty public is dropped only on newly created destinations. No managed
Supabase schema is recreated by the application recovery suite.

## Required evidence for future operational acceptance

All unknowns in the reconciliation matrix must be closed or explicitly excluded
with owner-approved recovery consequences. A future archive must bind a consistent
actual schema/data scope, approved recovery point, independently selected schema
fingerprint, tool/extension versions, role mapping, ciphertext integrity, independent
storage read-back and separately tested key custody. Verify all 15 observed tables
and any subsequently discovered objects, all PK/FK/index/unique/check definitions,
per-table record counts and private integrity summaries without printing rows.

Restore into a separate approved destination using compatible extension/provider
procedures. Test intended runtime grants/RLS, public-role denial, application
regressions and measured recovery objectives. An incomplete public archive cannot
be accepted as full Supabase recovery; auth/storage/realtime/vault and environment
exclusions require separate evidence. Compare actual restored state to the approved
manifest, not the target migrations by assumption. Any missing dependency, data,
constraint, role mapping or custody step means **reject recovery readiness**.

No operational backup, restore, managed-schema query, row access, credential
retrieval, key provisioning, Drive/Bitwarden access or cloud mutation is part of
these tests. Synthetic successful execution proves neither live schema compatibility
nor operational recoverability. See the security review for actual run results.
