# R6C authenticated backup rehearsal

`lib/backup-file.ts` provides maintenance-only streaming AES-256-GCM file
encryption and authenticated decryption. The versioned header is authenticated,
each file uses a fresh 96-bit nonce, and the key must contain 32 bytes. New files
use exclusive creation and mode 0600; existing files are never overwritten.
Corruption, wrong keys and truncated inputs remove the helper's incomplete
plaintext destination and fail. Each archive is bounded by the GCM single-message
limit (2^36 - 32 plaintext bytes); larger archives need a reviewed chunked format.

The destination must be in an operator-owned private scratch directory. Await
successful decryption before starting any restore; do not pipe unauthenticated
plaintext to PostgreSQL or read scratch files concurrently. Authentication proves
key possession and integrity, not freshness, approved source identity or business
completeness. An independently selected manifest must record source, timestamp,
source revision, checksums, scope and custody. Store the encrypted archive and
escrowed key separately with access review and a tested recovery custodian.

The native PostgreSQL fixture now creates an actual pg_dump archive, encrypts
and decrypts it with an in-memory random test key, verifies the original SHA-256,
rejects a corrupted encrypted copy with no surviving plaintext, and only then
creates the restore database and runs pg_restore. Restored journal, synthetic
legacy rows, constraints and RLS assertions pass. Unit tests also cover wrong
keys, modified headers/ciphertext/tags, truncation and existing destination
preservation. These are synthetic, network-disabled, tmpfs container tests.

This is not an off-site backup service or a production restore command. Provider
Storage objects, vault custody, encrypted off-site copies, retention and deletion
policy, real roles/RLS and authorized Supabase restore remain unverified; use
`R6C_SUPABASE_RECOVERY_CHECKLIST.md` for those separate gates. Proposed RPO 24h
and RTO 4h are planning targets requiring merchant approval and a timed,
representative rehearsal, not measured or promised recovery guarantees.
