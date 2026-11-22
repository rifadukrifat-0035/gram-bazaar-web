# W03 — Managed-service recovery acceptance (synthetic-only)

**Source implementation:** `scripts/verify-managed-recovery.mjs`, `scripts/managed-recovery-adapters.mjs`, and their synthetic refusal tests are required by the existing GitHub Actions workflow. **Status: synthetic source checks passed at `bb6ff4cd7f0c654d4b9e38cb70c3006088b17413`; exact-head run [44996217241](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44996217241) passed both jobs. Actual provider restore remains unimplemented and owner-gated.** A successful synthetic receipt is not a real Supabase recovery, not an authorization to export users or secrets, and not a production GO. SHA-256 receipt hashes detect accidental mutation; these are **not signatures** and are no substitute for authenticated encryption or independent key custody.

## Restore sequence and independent acceptance

| Service | Required future owner-approved reconstruction | Fail/stop evidence |
| --- | --- | --- |
| publicDatabase | Restore full schema + business rows from independently read-back authenticated archive. Compare catalog, 23-table expected mapping, counts, constraints and migration ledger | Missing table/row, drift, inconsistent ledger, invalid archive or missing encryption key |
| auth | Use provider-supported Auth identities procedure. Reconstruct app-controlled login/MFA, revoke stale sessions, verify re-enrollment, sign-in/out and emergency owner access | Incompatible provider API, credential/session continuity not proven, missing MFA recovery |
| storageMetadata | Reconstruct buckets, object-to-owner mapping, access policies and metadata | Missing object/bucket or permissions mismatch |
| storageObjectBytes | Separately recover byte payloads; compare content hashes and byte counts to metadata | Bytes missing or mismatched, unidentified versions, ACL drift |
| realtime | Recreate publication/channel configuration, validate synthetic subscribe/publish roundtrip | Missing privileges, failed subscribe, unsupported Realtime configuration |
| vault | Owner privately re-provisions secret values through supported provider; evidence contains **references/counts only**, not values | Exported secret value in artifact, unrecoverable owner-held key, unknown dependency |
| rolesAndGrants | Map least-privilege runtime identity, owner/operator role, schema rights and RLS, then deny unauthorized access | Runtime migration/privileged grants, bypassrls, missing RLS |
| extensions | Recreate only provider-supported extensions and compatible versions in dependency order | Unavailable or different extension capability |
| providerConfiguration | Owner-reviews Auth provider URLs, SMTP, DNS, redirects, webhook and provider settings by **names/categories** | Unreviewed provider settings or secret disclosure |
| applicationConfiguration | Privately recreate runtime variables, verify startup refusal, HTTPS origins, MFA and checkout safe paths | Secrets in logs, incorrect origin, real external provider activation |

Reconstruction order depends on provider capability; never assume restoring PostgreSQL `public` automatically restores managed Auth, Storage bytes, Vault or configuration. Missing services must fail closed, including if a historic scan found zero rows. Never claim session tokens or existing MFA factors will survive migration unless supported and independently proved.

## Offline source proof

```sh
node scripts/verify-w03-w05-source.mjs
node --test tests/w03-w05-source.test.mjs tests/managed-recovery.test.mjs
```

The verifier checks all ten explicit scope services, exact named payload shapes, per-domain content SHA-256 receipts, a cross-service readback digest, counts and semantic restrictions. The test suite rejects missing provider evidence, stale receipt, false live approval, wrong target environment, unproven MFA, metadata/byte mismatch, missing Realtime roundtrip, unexpected plaintext secret fields and runtime migration privileges. The example data are invented and in-memory only; receipt `readback.verified` is a synthetic input attestation, not an independent remote read-back.

## Owner-gated acceptance required later

Owner must choose full recovery scope and RPO/RTO, backup cadence and retention, key/copy custodians, quota limits and any deliberate exclusions; then separately authorize provider-specific data inventory and real encrypted read-back, followed by an isolated full-project restore. Recovered user access, object bytes, permissions, business transactions and measured downtime/data loss require independently observed results. Do not activate `--backup`, migrate the live DB, provision staging or merge `main` from this source phase.



## Adapter boundary added 2026-11-22

`scripts/managed-recovery-adapters.mjs` defines the required synthetic adapter order for all ten recovery domains, requires `NODE_ENV=test` and declared no-network/no-credential/throwaway context, and refuses missing services, unverified reports, unsafe secret claims, or malformed evidence hashes. It is not a sandbox: never pass operational adapters or closures that hold credentials to it. It registers rollback before each restore to cover partial writes and emits only verification state and SHA-256 references; raw adapter receipts are withheld. The six focused tests cover inventory/context refusal, failed Auth/Storage/Realtime/Vault checks, reverse rollback, partial-write cleanup and cleanup failure redaction.

This boundary does not contain Supabase credentials, make provider requests or prove provider recovery. The code intentionally leaves provider-specific operations and independent ciphertext read-back pending. Supabase documentation says project cloning excludes Storage objects and settings; database backups also exclude Storage object bytes. Keep Auth/MFA, Storage files/metadata, Realtime, Vault/key custody and configuration acceptance separate. No live export or restore was attempted.

Focused local result: 6 tests passed, 0 failed, 0 skipped. Exact-head Actions run [44995579757](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/44995579757) was running against source SHA `2b50b032ce885fa2f9370189e79f137995e5539a` when this note was written. The current documentation commit needs its own exact-head run.


## Exact-head source test result — 2026-11-22

The exact-head disposable PostgreSQL job reported 18 passed recovery/migration assertions, 0 failed and 0 skipped. This includes corrupted/truncated ciphertext refusal and the interrupted migration 007 rollback/restart fixture. The quality job passed all 36 steps, including the full dependency audits, 345 Unit/API tests (0 skipped), typecheck, ESLint, build, privileged MFA/browser checks and full desktop/mobile Playwright. Each browser project reported 89 passed and 3 expected skips. This verifies only the synthetic source contracts; it is not live Supabase recovery or production acceptance.
