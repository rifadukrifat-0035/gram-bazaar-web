# W03 — Managed-service recovery acceptance (synthetic-only)

**Source implementation:** `scripts/verify-managed-recovery.mjs` and `tests/managed-recovery.test.mjs`, now required by the existing disposable-postgres GitHub Actions job. **Status: source candidate, exact-head CI pending.** A successful synthetic receipt is not a real Supabase recovery, not an authorization to export users or secrets, and not a production GO. SHA-256 receipt hashes detect accidental mutation; these are **not signatures** and are no substitute for authenticated encryption or independent key custody.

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
