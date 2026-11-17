# Step 3.2B — manual backup source architecture

Superseding source-only transport, public-only export scope, Google Drive and
Bitwarden recovery contract: [Step 3.2D.7](STEP_3_2D7_BACKUP_TRANSPORT.md).
The direct-only and implicit whole-database descriptions below record the original
Step 3.2B design; Step 3.2D.7 defines the current proposed policy.

Prepared 2026-11-17. Baseline: `feat/r7h-staging-db-compatibility-20261109`,
`82ad8d77a914136bc9879634c4430468878d17e8`.
Branch: `feat/step-3-2b-secure-backup-workflow-20261117`.

This is source preparation and synthetic verification. No Supabase project was
contacted, no real credentials were used, and no persistent infrastructure was
changed. It is **not operational backup readiness**. Historical live table/record
counts are not assertions about current state or export completeness.

## Implemented source

| File | Responsibility |
| --- | --- |
| `lib/backup-policy.ts` | Pure target/TLS policy, reviewed dump argument/environment plan, checksum/authentication composition, source/restore separation, private storage contract |
| `scripts/backup-operator.ts` | Safe offline `--plan`; `--backup` always refuses before any process or connection |
| `.github/workflows/manual-backup.yml` | Dispatch-only synthetic rehearsal; pinned actions, read-only token, no secrets, no artifacts, no live mode |
| `scripts/verify-backup-postgres.mjs` | Creates/removes its own network-disabled PostgreSQL 17 container with tmpfs data/scratch |
| `scripts/verify-backup-postgres.ts` | Synthetic custom dump, authentication, negative cases and separate restore |
| `tests/backup-policy.test.ts` | Target, TLS, redaction, storage, restore and workflow security gates |
| `.github/workflows/r6-verification.yml` | Adds feature branch eligibility and synthetic verifier to existing CI |
| `package.json`, `package-lock.json` | Minimum Next.js 16.4.5 security patch to clear an inherited production audit failure |
| Three `docs/STEP_3_2B_*.md` files | Architecture, security review, operator evidence and remaining gates |

Existing `lib/backup-file.ts`, migrations 001–016, application source and
infrastructure files are unchanged. No dependencies added. The inherited
Next.js 16.4.3 lock failed CI for GHSA-mfr8-8qww-v76h; pinning the official
patched 16.4.5 release is the sole runtime dependency change, with its matching
env/SWC lock entries. The audit gate was not relaxed.

## Execution boundary

`--plan` reports source capabilities without reading a database URL. `--backup`
validates explicitly supplied configuration, then calls `configuredStorage()`,
which unconditionally throws. Neither path imports a database client or child
process API. Supplying credentials or an approval-shaped string cannot activate
an export. No real export or persistent restore executor is shipped.

The manual workflow only runs synthetic checks. It cannot dispatch from this
feature branch until GitHub recognizes the workflow on the default branch.
Do not merge or modify default-branch policy to work around that rule. Existing
R6 push CI tests source in disposable databases; it is not a live backup job.

## Future export contract — requires separate approval and implementation

1. An independently reviewed owner record binds exact project, direct hostname,
   `postgres` database, dedicated backup identity, archive scope and maintenance
   window. Environment strings alone are not approval evidence.
2. Target validation accepts only a direct `db.<project>.supabase.co:5432` URL
   matching that record, with exactly `sslmode=verify-full`. It rejects other
   query options, duplicate options, poolers, alternate ports, database/user
   mismatch and control-character password injection. URLs are never printed.
3. The reviewed `dumpPlan()` uses official PostgreSQL 17 `pg_dump --format=custom`,
   no shell, no interactive password, fixed TLS CA/hostname verification,
   TLS 1.2 minimum, bounded connection/lock/statement waits and
   `default_transaction_read_only=on`. The future executor must use exactly the
   returned environment, never spread ambient `PG*`, loader or URL overrides.
4. Supply a private 0600 libpq password file and approved CA under an owned 0700
   `/run/gram-backup` tmpfs directory. Escape password-file delimiters; prohibit
   symlinks and validate file ownership/modes. Neither files nor provisioning of
   a database role are implemented here. The dedicated role must be reviewed
   for complete RLS-visible export coverage without write/DDL privileges.
5. Use a new 32-byte cryptographically random key for each export. Escrow and
   verify recoverability in an owner-controlled secret manager under separate
   access controls before export. Do not pass keys in argv/logs or store them
   with archives. This milestone only generates ephemeral synthetic keys in
   process memory; it creates no cloud keys.
6. Export to private tmpfs scratch, seal with existing authenticated encryption,
   authenticate the resulting archive, and remove plaintext before upload.
   Inspect any pg_dump warnings privately; fail closed on unresolved warnings,
   incomplete scope, disk exhaustion or upload/read-back failure. Avoid restore
   SQL/data in logs. Never silently overwrite an older backup.
7. A separately reviewed adapter must attest actual provider controls, upload
   ciphertext immutably, read it back and compare SHA-256 before issuing a
   durable receipt. Include scope, target provenance, timestamp, client/server
   versions and authenticated manifest binding in the future recovery format.
   None of these provider operations may be enabled merely by configuring env.

## Encryption and integrity

The existing format is `GBBKv001`, a random 96-bit nonce and AES-256-GCM
ciphertext with a 128-bit authentication tag. Header bytes are authenticated as
AAD. Output uses exclusive creation and mode 0600. Decryption completes and
authenticates before any restore is permitted; failed partial output is removed.
SHA-256 detects transfer mismatch; GCM provides authenticity even if an attacker
recomputes the checksum. A wrong key, changed header/body/tag or truncation fails.

The primitive's per-message bound is `2**36 - 32` plaintext bytes. Larger exports
need a separately reviewed format. Private scratch is a caller requirement;
secure deletion on SSD filesystems is not promised. Abrupt host termination
cannot run JavaScript cleanup: use tmpfs plus runner/container destruction.

## Private off-site storage contract

`PrivateBackupStorage` defines attestation, ciphertext-only upload and durable
read-back verification. No adapter, destination, identity or credentials are
configured. `private-backup://...` is an opaque logical identifier, not an
upload URL. HTTP, filesystem, repository, GitHub artifact and raw provider URLs
are rejected by policy. Declarations do not prove provider ACLs.

Owner configuration must establish public-access blocking (including anonymous
listing and signed/public sharing), encryption at rest, off-site failure-domain
separation, MFA-controlled recovery readers, restricted immutable backup writers,
audited access and a 1–365 day retention decision. Thirty days in tests is a
synthetic policy example, not an adopted retention policy. Recovery credentials,
keys and receipts must survive runner deletion independently of the repository.
Provider ACL drift, deletion protection, lifecycle and recovery read-back must be
verified before activation. No GitHub artifact stores archives or keys.

## Recovery limits and provider context

Logical dumps do not include cluster roles, external media/object bytes, provider
configuration, every platform-managed recovery dependency or point-in-time
history. Scope and Supabase-managed schemas/extensions/ownership need separate
review. Synthetic restore success does not prove live Supabase restore readiness.
Manual exports provide no automatic RPO guarantee. Free-tier availability,
pause behavior, network support, storage capacity and egress costs require owner
review; this step purchases nothing. Supabase documents daily provider backups
for paid plans; do not assume Free provides them.

References checked 2026-11-17:
- https://supabase.com/changelog.md (no CLI is invoked by this implementation)
- https://supabase.com/docs/guides/platform/backups
- https://www.postgresql.org/docs/17/app-pgdump.html
- https://www.postgresql.org/docs/17/libpq-envars.html
- https://github.com/advisories/GHSA-mfr8-8qww-v76h
