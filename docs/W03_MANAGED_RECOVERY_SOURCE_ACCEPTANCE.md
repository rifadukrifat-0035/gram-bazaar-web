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

## Supabase recovery acceptance and stop conditions

The source runner remains synthetic-only. **OWNER_PENDING** covers choosing
scope, objectives, copy/key custody and approving each operation. **BLOCKED_EXTERNAL**
covers provider reconstruction until an authorized isolated project and
provider-specific evidence exist. Treat uncertain applicability as unresolved
until separately authorized inventory establishes it.

| Domain | Operator acceptance in the isolated target |
| --- | --- |
| Public database | Compare schema, records, constraints, sequences, and exact ledger history against the independently recovered archive. Reconcile the application and Supabase CLI migration histories separately if both are present. Stop on drift, missing metadata or unclassified migrations. [CLI recovery](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) |
| Auth | Validate provider users and identity links against application references. Reconfigure providers and require proven MFA or controlled re-enrollment, including the app's own privileged MFA. Establish a new session, then test denial of old refresh and access tokens and app sessions before exposure. Supabase sign-out revokes affected refresh tokens, while already-issued access tokens can remain valid until expiry. Keep the target closed until rejection or expiry is verified. [Sessions](https://supabase.com/docs/guides/auth/sessions), [sign-out](https://supabase.com/docs/guides/auth/signout), [MFA](https://supabase.com/docs/guides/auth/auth-mfa) |
| Storage metadata | Recreate bucket options and object placement with supported Storage operations. Verify ownership or approved identity mapping, MIME metadata, and positive and negative permissions using ordinary principals. Treat the managed Storage schema as read-only for object operations. [Storage schema](https://supabase.com/docs/guides/storage/schema/design) |
| Storage bytes | Capture the bytes separately. Compare expected bucket and object path, length and content SHA-256 to independently downloaded destination bytes per object. Stop on an incomplete listing, extra or missing objects, or any mismatch. Database backups omit file bytes. [Database backups](https://supabase.com/docs/guides/platform/backups), [Storage migration](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore#migrating-storage-objects) |
| Realtime | Recreate reviewed membership of `supabase_realtime` for Postgres Changes and any private Broadcast/Presence authorization on `realtime.messages`. Verify authorized round trips and unauthorized delivery or join denial. Stop if configuration or subscription access differs. [Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes), [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization) |
| Vault | Re-provision from owner custody through supported Vault operations. Map dependencies to the destination references and verify consuming behavior in isolation. Record references/counts and pass/fail only. Exclude plaintext and the `vault.decrypted_secrets` view from exports and evidence. Stop on missing custody or unmatched references. [Vault](https://supabase.com/docs/guides/database/vault) |
| Roles and grants | Map provider-managed and custom roles separately, re-provision custom login credentials privately, compare effective grants/default privileges/ownership and RLS, and verify restricted runtime denials. [CLI recovery](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) |
| Extensions | Check destination support, schema placement, version and dependency order before importing dependent objects. Stop on a missing or incompatible dependency. [Upgrading](https://supabase.com/docs/guides/platform/upgrading) |
| Provider configuration | Reconstruct Auth, email, redirects, networking, webhooks and integrations from a reviewed inventory. Check destinations and use synthetic or disabled external endpoints during the drill. [Restore to a new project](https://supabase.com/docs/guides/platform/clone-project) |
| Application configuration | Restore approved runtime setting names and inject values privately, with runtime/operator isolation. Verify startup refusal, private routing, MFA and checkout using synthetic accounts. Keep payment and courier activation disabled. [Operator package](W03_W05_OPERATOR_PACKAGE.md) |

Before reconstruction, an independent operator must retrieve ciphertext from
the approved secondary copy, compare the expected digest and authenticate the
archive with an independently retrieved owner-held key. Missing keys,
authentication failures and incomplete archives stop the drill before restore.
After a partial failure, keep the target closed, record failed domain/phase and
cleanup status without raw provider messages, and verify removal of partial
isolated state and plaintext scratch files before retry. Preserve the encrypted
copy and use a clean isolated target for the retry. The public database archive
covers one part of the complete project.

The synthetic Auth receipt requires an explicit positive stale-session
rejection check in addition to MFA re-enrollment and session reissue. The
synthetic runner returns only fixed service/phase and rollback-failure names on
error. It withholds adapter exceptions, which can contain raw input.

Supabase's dashboard clone requires a paid plan and physical backups, so it
is outside the zero-cash procedure. If inventory identifies other data
encrypted with the Supabase project root key, Vault value re-provisioning
alone leaves that data unresolved. Keep that scope BLOCKED_EXTERNAL pending a
separately approved recovery decision and isolated proof. The archive
encryption key and the provider root key serve separate purposes.
[Dashboard clone prerequisites](https://supabase.com/docs/guides/platform/clone-project)
· [CLI root-key considerations](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
