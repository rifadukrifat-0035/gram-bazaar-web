# Step 3.2D.9 — adversarial review and verification

Review date: 2026-11-17. Required/fetched base:
`d3b8b633599993f639aa514bf1ffda293dfb8699`. A distinct adversarial review pass
was performed by the same engineering agent after implementation. This is not
independent-personnel certification or production recovery approval.

## Findings and fixes

| Finding | Disposition |
| --- | --- |
| Target migration definitions could be mistaken for actual legacy columns. | Separate owner-supplied historical summary from PostgreSQL-generated target; all legacy column comparisons unknown, absent-table comparisons not applicable. No inferred missing-column claims. |
| Identical legacy-shaped fixture counts could imply discovery of legacy definitions. | Explicitly label 001–003 as a synthetic migration-era fixture only. Historical aggregate comparisons and exact target remain separate. |
| Static SQL interpretation misses procedural/default/index behavior. | Execute every actual migration in PostgreSQL 17 with checksums, no application initializer/ledger. Preserve all migration source bytes. |
| pg_dump may restore an explicit owner-only ACL as equivalent default/null ACL. | Compare effective table ACL with acldefault rather than raw null representation. Still compare owner, schema ACL and default privileges; actual grant/owner drift is rejected. |
| Partial archive rollback can leave public absent. | Catalog query tolerates missing schema and records the incomplete state; acceptance rejects it, rather than inventory query failing before comparison. |
| Encryption could be verified separately from the archive used to restore. | Legacy restore consumes authenticated decrypted archive, checks plaintext digest, then runs pg_restore. Corrupt/incomplete ciphertext leaves no scratch output. |
| Legacy export alone would omit target-only structures. | Add a second full target export/restore after synthetic upgrade, checking exact catalog and all synthetic product/order/inventory fields. |
| Container readiness could observe entrypoint's temporary initialization server. | Wait for PID 1 to be postgres and pg_isready success. Child checks version, PID, loopback-only interface and tmpfs data. |
| Remote Docker redirection or ambient PG variables could cross source-only boundary. | Fixed local socket and explicit PATH-only host subprocess environment; child supplies fixed Unix socket and explicit environment. No .env loading, caller targets, published ports, network, credential input or writable source mounts. |
| A matching catalog could be interpreted as operational readiness. | Comparison API always returns realRecoveryReady=false. Document independent reference/provenance/freshness/custody/provider gates. |
| Replaying migration013/015 could silently reinterpret history or conflict. | Document semantic UPDATE and refusal; verify original fields preserved, expected legacy marker added and duplicate active courier records refused without deletion. No baseline adoption or new ledger. |

## Verification scope

All new PostgreSQL objects, records, archive bytes and encryption test bytes are
synthetic and disposable. The suite creates no persistent resource. The existing
R6 PostgreSQL regression separately exercises its old ledger/adoption behavior
only inside its owned fixture; that is not adoption of the real legacy database.
No new migration ledger or applied marker is created by the reconciliation suite.

The immutable migration files, backup-policy/scope/Drive/operator modules and
manual backup workflow were compared against the base and remain byte-for-byte
unchanged. Existing configuredStorage refusal and --backup refusal tests pass.
The only existing-source change is feature-branch CI eligibility and the new
offline acceptance step. CI remains contents:read with persisted credentials
disabled; no repository settings/secrets, deployment or live executor is added.

The Supabase and PostgreSQL best-practices skills guided the review. Public
changelog retrieval returned HTTP 403; no current provider capability claim is
based on that request. Managed-schema procedures here are remaining design gates,
not newly verified provider behavior. No Supabase project tool was called.

## Local commands and results

Run directory: `/workspace/gram-bazaar-web`, Node 24.22.1. A clean locked dependency
install used `npm ci --cache=/tmp/gram-d9-npm-cache` (lockfile unchanged). The first
install attempt failed because the ambient npm cache was read-only. Initial test
development failures (Docker empty port representation, raw ACL equivalence,
absent schema inventory and formatter-sensitive source assertions) were fixed
before the final runs. Captured child/Docker executions use approved local host
execution because the default sandbox suppresses some nested Node test output.

| Exact command | Result |
| --- | --- |
| `node scripts/reconcile-legacy.mjs --check` | PASS; reproducible historical matrix |
| `node --import tsx --test tests/recovery-reconciliation.test.ts` | PASS 4, failed 0, skipped 0 |
| `node scripts/verify-recovery-postgres.mjs` | PASS 11 acceptance groups, failed 0, skipped 0; committed manifest matched |
| `node --import tsx --test tests/backup-policy.test.ts tests/backup-transport.test.ts tests/r6-backup-file.test.ts tests/recovery-reconciliation.test.ts tests/staging-compatibility.test.ts` | PASS 67, failed 0, skipped 0 |
| `node scripts/verify-backup-postgres.mjs` | PASS; existing synthetic archive/TLS-plan/RLS-reader/scope/encryption/restore regression |
| `node scripts/verify-r6-postgres.mjs` | PASS; existing isolated migration/ledger/concurrency/checksum/rollback and encrypted export/restore |
| `node scripts/verify-staging-roles-postgres.mjs` | PASS; runtime/migrator/RLS/DDL restrictions |
| `node scripts/verify-staging-tls.mjs` | PASS; local synthetic CA trust, wrong hostname and untrusted CA refusal |
| `npm test` | PASS 333, failed 0, skipped 0 (Unit/API, including new reconciliation cases) |
| `node scripts/verify-r6-identity-postgres.mjs` | PASS; isolated MFA rotation/revocation/retirement |
| `node scripts/verify-r5-review-postgres.mjs` | PASS; isolated order review, stock/COD, courier and outbox concurrency |
| `node scripts/verify-r6-startup.mjs` | PASS; startup refusal, safe liveness and no database initialization |
| `node --import tsx scripts/verify-r6-security-versions.ts` | PASS; offline security floors |
| `node --import tsx scripts/scan-committed-secrets.ts` | PASS; all tracked/staged source files, zero signature findings |
| `git diff --cached --check` | PASS |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| Isolated `npm run build` command below | PASS; no real database selected |

The build command used a clean environment (only examples, no private .env files
exist in this checkout):

```sh
env -i PATH=/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin:/usr/local/bin:/usr/bin:/bin HOME=/tmp NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 SITE_URL=https://ci-preview.example.invalid DATABASE_URL=postgresql://ci:ci@127.0.0.1:5432/isolated_build_no_server npm run build
```

Exact final SHA and GitHub run conclusions belong in the external handoff: a
commit cannot truthfully contain its own SHA or the result of a run that has not
finished. Local browser E2E was not rerun for this source-only change; the retained
GitHub workflow includes owner-preview/MFA/full desktop/mobile regressions. Its
observed results must be reported separately, never assumed from local passes.

## Remaining blockers and safety statement

Legacy column/type/constraint/index/function/dependency and privilege definitions,
current inventory and applied history remain unknown at the documented granularity.
No live recovery readiness follows. Public schema filtering is not full provider
recovery. Real scope authorization, catalog closure, role/extension compatibility,
independent encrypted storage/read-back, key custody and separate restore rehearsal
must precede migration approval. No live backup adapter or CLI activation exists.

No live Supabase connection/query, real export/backup/restore, customer/account
record access, real credential/secret/key access or creation, Drive/Bitwarden
access, cloud resource/configuration change, repository settings/secrets change,
main merge or production deployment occurred. Only synthetic test keys and
fixtures were used. Publication is limited to the requested feature branch.
