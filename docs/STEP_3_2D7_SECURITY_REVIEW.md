# Step 3.2D.7 — adversarial engineering review and evidence

Review date: 2026-11-17. Baseline `4201ae02d4419cdbed6695916f9cd116108cb6ed`.
A separate adversarial review pass was conducted after implementation by the same
engineering agent; this is not third-party certification or independent personnel
sign-off. Source-only scope and synthetic tests cannot establish production readiness.

## Findings, fixes and residual risks

| Finding                                                                                    | Disposition                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prior direct-only policy could not support IPv4 shared sessions safely                     | Exact approved host + role.project binding and explicit mode; cluster never inferred. Transaction mode and URL redirects/overrides refused.                                                                                             |
| A CA path alone does not establish approved CA identity or pooler trust                    | Require host-bound PEM/digest approval and CA certificate parsing. Actual chain/SAN/libpq compatibility and private file provisioning remain gates.                                                                                     |
| URL parser silently removes raw whitespace, and decoded controls can inject passfile lines | Reject raw whitespace/backslashes and malformed percent encoding before parsing; reject decoded ASCII controls. No URL or credential logging.                                                                                           |
| Planned unfiltered dump lacked a precise recovery scope                                    | Narrow explicitly to public, expose incomplete scope in plan, document managed schemas/bytes/roles/dependencies. No privilege expansion.                                                                                                |
| Schema-filtered dump creates public on restore                                             | First synthetic rehearsal correctly failed against existing empty public; prepare only the new disposable destination by dropping its empty public schema. Preserve single-transaction/exit-on-error. Source is never a restore target. |
| Sharing booleans and encrypted filenames are inadequate upload evidence                    | Validate complete effective ACLs and folder/owner identity, authenticate GCM with opaque snapshot proof, checksum ciphertext, then independent fake read-back before receipt.                                                           |
| Mutable input could change after authentication                                            | Keep private byte snapshot; explicit mutation regression passes. Production streaming snapshot design remains unimplemented.                                                                                                            |
| Provider truthy values could masquerade as complete permission/upload attestation          | Require strict true/false values. Test incomplete upload, permission drift and object folder/name/size mismatches.                                                                                                                      |
| Drive permits duplicate names, update and deletion                                         | Contract requires atomic external reservation and separately controlled protected recovery copy. No native WORM or deletion guarantees claimed; collision refuses.                                                                      |
| A receipt is not proof that key retrieval/full recovery works                              | Receipt explicitly recoveryVerified=false. Owner Bitwarden retrieval and complete isolated recovery remain mandatory.                                                                                                                   |
| CLI did not need even to inspect credentials while refusing                                | Remove BACKUP_DATABASE_URL/approval-env reads entirely; --backup calls always-refusing configuredStorage directly.                                                                                                                      |
| Inherited local modules were incomplete                                                    | Fresh npm ci in isolated worktree; no dependency/lockfile changes. TypeScript fixture typing corrected. No gate relaxed.                                                                                                                |

Operator, scope and Drive modules have no network client, OAuth SDK, credential
loading or live export call. Source tests enforce this boundary. Existing manual
workflow stays dispatch-only, read-only, no secrets and no artifact step. The R6
workflow only adds feature-branch eligibility; its existing artifact step is limited
to owner-preview screenshots, never backup archives or keys. Do not dispatch the
manual workflow or merge to work around GitHub default-branch dispatch availability.

Test fakes exercise public/shared/missing/trashed/misbound folder rejection,
incomplete permission inspection, interrupted upload, read-back mismatch, failed
receipt persistence, collision, tampered ciphertext/tag, wrong key/hash, plaintext,
forged proof, mutation and post-upload permission drift. A failure can leave an
unverified fake orphan but yields no durable receipt; automatic deletion is absent.
The future real adapter must never suppress partial failures or publish receipts
before their independent durable persistence.

## Verification evidence

Commands ran in `/workspace/gram-bazaar-d7` with Node 24.22.1 and locked
Next.js 16.4.5. Captured subprocess/Docker checks used approved host execution
because the default sandbox does not correctly expose captured child output.
Only owned network-none PostgreSQL containers and local synthetic TLS fixtures
were used. No Supabase project tool was invoked.

| Check                                            | Result                                                                                                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh `npm ci`                                   | PASS; lockfile unchanged                                                                                                                                                   |
| Focused policy/transport/file tests              | PASS 55, zero failed/skipped                                                                                                                                               |
| `node scripts/verify-backup-postgres.mjs`        | PASS; PostgreSQL 17 custom public export, full-reader RLS denial, SHA/GCM negative cases, separate restore, 2 products/3 orders, PK/FK/CHECK/RLS, managed/custom exclusion |
| `node scripts/verify-r6-postgres.mjs`            | PASS; existing migration/adoption/concurrency/checksum/rollback and encrypted dump/restore regression                                                                      |
| `node scripts/verify-staging-roles-postgres.mjs` | PASS; runtime/migrator, RLS/DDL denial                                                                                                                                     |
| `node scripts/verify-staging-tls.mjs`            | PASS; CA trust, hostname mismatch, untrusted CA refusal                                                                                                                    |
| `npm run typecheck`, `npm run lint`              | PASS                                                                                                                                                                       |
| Safe isolated production build                   | PASS; telemetry disabled, synthetic loopback DB URL; no DB server selected                                                                                                 |
| Security-version floor check                     | PASS                                                                                                                                                                       |
| Staging compatibility + R7H final audit tests    | PASS 13, zero failed/skipped                                                                                                                                               |
| `npm audit --omit=dev`                           | PASS; zero vulnerabilities                                                                                                                                                 |

GitHub CI outcomes are recorded in the final handoff; no unobserved run is
asserted to pass here. Synthetic TLS cert/key material is
fixture-only; public certificate PEMs are committed and disposable signing keys
were removed. No actual backup encryption key was created. The AES key used by
Drive unit tests is an openly fixed synthetic fixture, never suitable for live use.

## Activation remains blocked

See [transport and recovery contract](STEP_3_2D7_BACKUP_TRANSPORT.md) for the scope
matrix, Drive/Bitwarden runbooks and every unresolved owner/live-verification gate.
In particular, public-only scope, unaudited provider TLS/ACLs, absent production
adapter/executor, uncreated key custody and unverified full recovery prevent a
real backup from being considered safe or durable.
