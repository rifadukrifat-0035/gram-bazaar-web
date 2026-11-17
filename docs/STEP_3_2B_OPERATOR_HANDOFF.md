# Step 3.2B — operator handoff

Date: 2026-11-17 UTC. Baseline `82ad8d77a914136bc9879634c4430468878d17e8`.
Branch: `feat/step-3-2b-secure-backup-workflow-20261117`.

Source implementation is complete for the deliberately disabled live boundary.
Do not run a real backup, connect to the existing Supabase project, apply
migrations, merge, deploy or proceed to Step 3.2C under this authorization.

## Safe local commands

```sh
node --import tsx scripts/backup-operator.ts --plan
node --import tsx --test tests/backup-policy.test.ts tests/r6-backup-file.test.ts
node scripts/verify-backup-postgres.mjs
```

`--plan` reports no connection, no configured storage and live export disabled.
`--backup` always exits 1. Do not supply real credentials to demonstrate this.
The PostgreSQL verifier requires local Docker and the existing locked Node
dependencies. It creates only its own network-disabled, tmpfs-backed container
and synthetic rows. It removes the container on ordinary success/failure.

## Verification evidence

Commands run in the isolated baseline worktree with Node 24.22.1. Initial checks
reused installed versions matching package.json (`npm ls --depth=0`); after the
CI audit finding, a fresh `npm ci` installs the updated isolated lockfile.
Docker/subprocess/socket tests used the host's approval-supported execution path
because the default command sandbox cannot reach the proxy/Docker or capture
Node subprocess output. This did not bypass platform approval.

| Exact command | Result |
| --- | --- |
| `node --import tsx scripts/backup-operator.ts --plan` | PASS: offline source plan, live export false |
| `node --import tsx --test tests/backup-policy.test.ts tests/r6-backup-file.test.ts` | PASS: 10 tests |
| `npm run typecheck` | PASS after environment type correction |
| `npm run lint` | PASS |
| `npm test` (before Next security patch) | PASS: 284 tests, 0 failed, 0 skipped; 139.4 seconds |
| `npm ci` (after minimum Next.js 16.4.5 patch) | PASS: fresh isolated locked install |
| `npm audit --omit=dev` (after patch) | PASS: zero production advisories |
| `node scripts/review-r7h-dependency-audit.mjs` (after patch) | PASS: only the pre-existing approved dev-only moderate advisory propagation |
| `npm run typecheck` and `npm run lint` (after patch) | PASS |
| `node --import tsx scripts/verify-r6-security-versions.ts` (after patch) | PASS |
| `npm test` (after patch, fresh install) | PASS: 284 tests, 0 failed, 0 skipped; 166.9 seconds |
| `env NEXT_TELEMETRY_DISABLED=1 SITE_URL=https://ci-preview.example.invalid DATABASE_URL=postgresql://ci:ci@127.0.0.1:5432/isolated_build_no_server npm run build` | PASS: Next.js 16.4.5 production build; no persistent database |
| `node scripts/verify-backup-postgres.mjs` | PASS: PostgreSQL 17 custom dump, SHA-256/GCM, negative integrity cases, separate restore, 2 products/3 orders, structure/PK/FK/CHECK/RLS |
| `node scripts/verify-r6-postgres.mjs` | PASS: migration ledger/adoption/concurrency/checksum/rollback and encrypted pg_dump/pg_restore regression |
| `node scripts/verify-staging-roles-postgres.mjs` | PASS: runtime/migrator privileges, RLS and DDL denial |
| `node scripts/verify-staging-tls.mjs` | PASS: synthetic trusted CA, hostname mismatch and untrusted CA refusal |
| `node scripts/verify-r6-identity-postgres.mjs` | PASS: concurrent MFA rotation/revocation and complete retirement snapshot |
| `node scripts/verify-r5-review-postgres.mjs` | PASS: commerce concurrency, approval/dispatch, RLS, idempotency and worker leases |
| `node --import tsx scripts/scan-committed-secrets.ts` | PASS: tracked-file offline signature scan; rerun after staging new source |

The initial full `npm test` run passed 273 cases but hit a native V8
`jit_page_->allocations_.erase(addr)` crash in the existing reporting file.
`node --import tsx --test tests/r5-reporting.test.ts` then passed all 11 cases.
A subsequent full run found the new formatter-sensitive isolation assertion;
that assertion was fixed and the focused 10 tests passed again. The final full
run passed 284/284 as recorded above. No native runtime fix is claimed.
The fresh-install run after the Next.js security patch also passed 284/284.
Application UI source is unchanged. The dependency patch is covered by the
existing CI build/browser requirements; no browser gates were removed.

## CI evidence

Existing R6 verification is eligible on this isolated branch and includes the
new synthetic PostgreSQL verifier. Inspect the exact branch head's run, not a
passing ancestor:

https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/workflows/r6-verification.yml?query=branch%3Afeat%2Fstep-3-2b-secure-backup-workflow-20261117

The new dispatch workflow has not been run: it is absent from the default branch.
That GitHub availability requirement must not be bypassed by merging.

[Run 44084124782](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44084124782),
head `6e57155fb28c0ee8565665761aab9330290f9cb0`: disposable-postgres **success**,
including the new backup verifier and all existing PostgreSQL checks. Quality
**failed** at `npm audit --omit=dev` for baseline Next.js 16.4.3 and
[GHSA-mfr8-8qww-v76h](https://github.com/advisories/GHSA-mfr8-8qww-v76h).
Subsequent quality tests/build/browser steps were skipped. No artifacts were
uploaded. This is an inherited dependency finding, not a backup-test failure.

The follow-up pins Next.js to the official minimum patched 16.4.5 release,
updates its matching lockfile entries, and retains all audit/CI gates. The final
engineering handoff identifies the follow-up pushed commit and its exact CI run;
the earlier passing database job does not establish that later head's CI status.

## Remaining owner actions — separate authorization required

1. Approve export scope, exact project/database/role, maintenance window and
   RPO/RTO. Historical audit counts are not a current export inventory.
2. Approve and configure least-privilege backup credentials, approved direct
   endpoint and CA; review RLS completeness and Supabase-managed schemas.
3. Select private off-site storage and approve cost, access, retention/deletion,
   immutability, encryption and audited recovery readers. Implement and review
   the adapter's actual control attestation and durable read-back verification.
4. Establish separate durable key escrow, recovery access and manifest/receipt
   custody. Prove retrieval independently of a runner or GitHub artifact.
5. Review and explicitly authorize a future live executor and protected manual
   environment, including allowed refs, reviewers, no self-approval and minimal
   secrets. The current workflow cannot perform a real export.
6. Separately authorize a real export and recovery rehearsal in an isolated,
   access-controlled destination. None is authorized by Step 3.2B.

## Safe future recovery procedure

Obtain owner authorization and a separate destination first. Retrieve ciphertext
and durable receipt privately, verify checksum, obtain the key from separate
escrow, and fully authenticate into private ephemeral scratch. Stop on any
mismatch; never stream unauthenticated plaintext to pg_restore. Verify target
identity independently (including endpoint aliases) and reject the source
project/host. Inspect archive list and schema/data privately; dumps can contain
executable SQL. Prepare reviewed roles/extensions/ownership and restore with
error-stop and a transaction where supported. Verify table/column definitions,
counts, representative constraints, RLS, application compatibility and recovery
objectives. Remove plaintext, revoke temporary access and retain only sanitized
evidence. A failed restore should discard the separate target; never retry into
the source or overwrite the last verified backup.

## Rollback and retention

Source rollback is a normal revert of backup-specific changes; preserve the
Next.js security patch or replace it with an equally reviewed patched version.
No database rollback is needed. Do not force-push, merge or deploy. No backups or external resources were
created to delete. Any future retention lifecycle must preserve the last
verified recoverable copy and its key until a replacement has passed recovery
checks; delete archives/keys under separate audited policy and legal obligations.
Free-tier provider backups and manual-export RPO are not guaranteed by this work.

Next: owner review of this source-only milestone. Stop before Step 3.2C.
