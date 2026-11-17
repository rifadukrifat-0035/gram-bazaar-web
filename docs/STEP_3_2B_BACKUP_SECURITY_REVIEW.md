# Step 3.2B — security review

Reviewed 2026-11-17 in a separate implementation review pass. This is an
engineering self-review, not third-party certification. Scope: baseline
`82ad8d77a914136bc9879634c4430468878d17e8` plus the Step 3.2B source diff.

## Findings and disposition

| Area | Review result |
| --- | --- |
| Persistent access | Operator has no executable DB/export path; unconfigured storage always refuses. No Supabase MCP project tools used. |
| Target / TLS | Exact approved direct project/database/user; verify-full only; arbitrary libpq parameters, duplicates and unsafe SSL rejected. Actual server identity and role coverage remain future gates. |
| Shell injection | No shell in operator or dump plan; fixed executable/argument arrays. Docker readiness uses a constant shell expression without user input. |
| Environment leakage | Operator never prints env/argv/errors. Planned pg_dump env is allowlisted. Synthetic SQL binaries get a fixed Unix-socket env; host URLs are ignored. Docker client environment is not forwarded into the container. |
| Secret handling | Synthetic sentinel redaction verified through CLI subprocesses. Synthetic keys use randomBytes(32), never logs/env/artifacts; key buffers cleared best effort. No real keys/passwords obtained. |
| Encryption | Existing AES-256-GCM uses authenticated header, random nonce and complete tag check before restore. Key length, per-message size and exclusive output creation reviewed. |
| Integrity | SHA-256 checked before decryption; recomputed checksums do not bypass GCM. Modified header/body/tag, truncation, wrong key and wrong checksum tested. |
| Temporary plaintext | New rehearsal uses private 0700 scratch, encrypted/decrypted files 0600, tmpfs data and scratch. Plain dump removed after encryption. Finally removes owned scratch; container removal errors fail the wrapper. |
| Cleanup failure | SIGKILL/runner loss cannot guarantee finally; tmpfs and container lifecycle contain residue. No production executor exists. Existing R6 regression scratch is container-only and destroyed with its container. |
| Storage | Public destinations fail policy; adapter intentionally unavailable. No uploads or artifacts in manual workflow. Provider ACL attestation cannot be replaced with caller assertions. |
| Restore isolation | Same host or project rejected despite different role/database/case. Only internally generated disposable targets are executed; no arbitrary persistent restore URL supported. DNS aliases need independent review before any future persistent restore implementation. |
| CI triggers | New operator workflow has workflow_dispatch only. Existing push workflow runs synthetic source tests; no backup credentials or live job added. |
| Supply chain | Existing dependencies reused; new workflow actions pinned to commit SHAs. PostgreSQL rehearsal follows existing postgres:17-bookworm convention; production client/image pinning needs future provenance review. |
| Application scope | No application source, migration 001–016, staging/production infrastructure, credential or project changes. Existing Next.js dependency patched to 16.4.5 for the inherited CI audit failure. |

## Required security cases

1. Missing credentials: CLI exits 1 with generic refusal.
2. Wrong project/database/user/port: rejected before any connection.
3. Unsafe SSL and URL overrides: rejected, including duplicate sslmode.
4. Secret-free output: sentinel passwords and hostile argv never echoed.
5. Public storage: policy rejects public flags and non-private destinations;
   even valid declarations cannot activate the absent adapter.
6. Encryption round-trip: binary fixture and PostgreSQL archive match hashes.
7. Tampered/truncated archives: refused, no restorable scratch remains.
8. Wrong key: refused, no restorable scratch remains.
9. Source as restore target: rejected for host/project identity matches.
10. Synthetic CI isolation: wrapper always creates a network-none container;
    fixed Unix socket SQL environment has no persistent URL input.
11. No automatic live backup trigger: workflow source guard verifies dispatch
    only, no secrets/artifacts/live mode.
12. Existing migration/backup and staging regressions: commands and results in
    the operator handoff.

## Review fixes

Initial verification exposed a TypeScript environment typing issue, corrected
with a typed, restricted child environment. The sandbox blocked captured Node
subprocesses with EPERM; approved execution outside that sandbox passed the CLI
tests. Neither issue required database access or weaker assertions.

A formatter-sensitive source assertion was corrected to accept whitespace.
Review also removed a negative pg_restore invocation that named the synthetic
source database even though its input file was absent. Negative cases now use
offline archive inspection only; the sole executed restore names the separate
disposable destination. All these checks were rerun after the fixes.

The first pushed-head CI run passed every disposable PostgreSQL step but failed
the existing production audit on Next.js 16.4.3 (GHSA-mfr8-8qww-v76h). The official
advisory identifies 16.4.5 as patched; that exact minimum version and matching
env/SWC lock entries were updated. No dependency was added, audit exception
introduced or security gate weakened. Dependency audits, static checks and the
unit/API suite are repeated; existing CI retains build/browser requirements.

## Residual gates

No claim is made about live backup completeness, actual Supabase TLS/permissions,
cloud storage privacy, restore RTO, key escrow or provider disaster recovery.
Future activation needs separate owner authorization, provider adapter review,
least-privilege identity/CA setup, reviewed resource capacity, real-data handling
controls and a separately approved isolated recovery rehearsal. Keep live export
disabled until all are evidenced. No high-severity issue remains in the shipped
source-only execution path.
