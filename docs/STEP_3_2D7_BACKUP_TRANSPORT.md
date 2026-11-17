# Step 3.2D.7 — source-only transport and recovery contract

Baseline: `4201ae02d4419cdbed6695916f9cd116108cb6ed`, verified against
`origin/feat/step-3-2b-secure-backup-workflow-20261117` on 2026-11-17.
Feature: `feat/step-3-2d7-backup-transport-hardening-20261117`.

No production readiness claim follows from these synthetic tests. The existing
Supabase database is a **legacy schema: do not apply migrations before a verified
recoverable backup**. Existing R6/R7 work, encryption primitives, security gates
and application access are preserved. No live executor or configured provider
adapter exists. `--backup` always refuses; `--plan` is offline.

## Connection and TLS contract

An independent owner approval record must bind project, connection mode, exact
host, database, role, CA bytes/digest and scope. Values supplied by the same caller
are declarations, not independent approval evidence. Legacy target objects without
`mode` mean direct only. New approvals should specify `direct` or `session-pooler`.

| Mode           | Endpoint                                                                                            | Port | User                                       | Database |
| -------------- | --------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------ | -------- |
| direct         | exact `db.<approved-project>.supabase.co`                                                           | 5432 | exact approved role                        | postgres |
| session-pooler | exact owner-copied hostname from Connect, constrained to a single label under `pooler.supabase.com` | 5432 | exact `<approved-role>.<approved-project>` | postgres |

No cluster index is inferred from region/project. No owner endpoint is configured.
The synthetic host is a test fixture, not an endpoint recommendation. Port 6543,
unknown clusters, arbitrary Supabase hosts, suffix spoofing, user/project mismatch,
fragments, malformed escapes, encoded usernames, raw whitespace/backslashes,
control-character passwords, duplicate parameters and all parameters except the
single `sslmode=verify-full` are refused. Percent-encoded normal password delimiters
are supported. Errors never contain the supplied URL/password.

`dumpPlan()` validates the target independently and uses argument arrays, an
absolute executable, explicit environment, `PGSSLMODE=verify-full`, approved
`PGSSLROOTCERT`, TLS >=1.2, timeout 10 seconds, port 5432 and read-only transaction
options. There is no ambient hostaddr/service/PGPASSWORD or weaker TLS fallback.
`PGHOST` is the **actual selected endpoint**: libpq uses that hostname to verify
the peer certificate, including in pooler mode. Do not substitute the direct host
or assume its CA covers the pooler. The plan requires CA PEM, a matching independently
approved SHA-256, a CA certificate and host binding; it does not install files.

Future executor must verify certificate lifetime/chain/provenance and provision
the exact reviewed CA bytes and escaped passfile in private 0600, non-symlink files
under owned 0700 tmpfs. Use only the returned environment, never a merged ambient
environment. Validate tool versions and warnings privately. These filesystem,
server-certificate and actual Supavisor compatibility checks remain activation
gates. No shell may receive credentials. Public certificate fixtures contain no
private keys. Offline OpenSSL tests prove a synthetic pooler SAN passes and the
direct hostname fails against the same leaf; they do not attest Supabase TLS.

## Proposed export scope and recovery matrix

The plan now explicitly uses `--schema=public`, narrowing the previous implicit
whole-database plan. This is a partial logical archive, not a complete Supabase
backup. The plan report exposes incomplete recovery and excluded/unknown categories.
No higher privilege or silent schema expansion is permitted.

| Category                              | Classification                                 | Recovery contract / limits                                                                                                                                                                                                     |
| ------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Application-managed public schema     | Included in proposed logical PostgreSQL export | Schema definitions/data, sequence state, constraints, indexes, policies, ownership/ACL references where pg_dump emits them and role has access. Does not prove dependencies outside public are included.                       |
| Supabase-managed auth                 | Requires additional investigation              | Excluded by current filter. Requires provider-supported schema/data/version and sensitive-user-data recovery procedure, privileges and managed-role mapping.                                                                   |
| Supabase-managed storage metadata     | Requires additional investigation              | Excluded by current filter. Metadata reconstruction must agree with separately recovered object bytes and provider schema version.                                                                                             |
| Custom schemas and extensions         | Requires additional investigation              | Custom schemas excluded. Public objects can reference other schemas/types/functions/extensions; extension-owned contents, versions and installation privileges must be inventoried without assuming filter dependency closure. |
| Database roles and privileges         | Requires separately controlled export          | pg_dump does not create cluster roles. Public ACL/owner references may exist but are insufficient. Review minimal role/grant mappings separately; avoid role-password/global-secret export.                                    |
| Supabase Storage object bytes         | Requires separately controlled export          | Never included in pg_dump; reconcile separately controlled ciphertext object export with metadata and a consistent recovery point. No adapter implemented.                                                                     |
| External provider configuration       | Not covered                                    | OAuth/provider secrets, SMTP, DNS, network rules, platform infrastructure and service configuration require separate owner inventory/recovery controls.                                                                        |
| Application environment configuration | Not covered                                    | Secret-free inventory and separate secret custody/reconstruction; never dump process env or commit secrets.                                                                                                                    |

`pg_dump` defaults to failing when a role cannot bypass applicable RLS for full
data export. Do not use `--enable-row-security` to accept a partial visible subset,
disable policies, grant elevated roles, or ignore warnings. Synthetic limited-role
RLS denial tests demonstrate refusal, not live coverage. Approval requires a
coverage/privilege/dependency inventory and a supported recovery procedure; missing
coverage blocks a real backup rather than broadening access.

Restore order: provision reviewed compatible PostgreSQL/extensions and minimal
roles first; restore pre-data definitions, data, then post-data constraints/indexes/
policies, with provider-managed services handled by their approved procedure.
Review owners, grants, SECURITY DEFINER functions and RLS policies before enabling
traffic. Synthetic restore uses a fresh separate database, drops only its empty
public schema to accommodate CREATE SCHEMA, and uses `--no-owner --no-acl` deliberately;
this verifies structure/data/constraints/RLS flags, **not production ownership or
ACL fidelity**. It asserts auth/storage/custom schemas are excluded and source
rows survive. A public-only archive cannot satisfy full legacy recovery readiness.

## Google Drive encrypted handoff

Owner-reported folder name: **GramBazaar-Encrypted-Backups**; Restricted sharing
is owner-reported, not API-attested. Folder names are not identity. The future
adapter must bind a verified folder ID and owner principal ID, reject trashed or
wrong folders, exhaust permissions pagination, inspect inherited/effective access,
and fail if it cannot prove sole owner access. Reject public/domain/group/link
or additional users, even read-only sharing. Check before and after upload;
permissions can still race and drift, requiring ongoing monitoring.

`GoogleDriveBackupAdapter` defines permission inspection, exclusive object creation,
independent read-back and durable receipt persistence. Only a test fake exists.
`rehearseDriveHandoff()` is dependency-injected and disconnected from the operator.
An opaque runtime proof binds a private copy of GBBKv001 bytes authenticated with
AES-256-GCM and SHA-256; plaintext or a forged type assertion cannot pass. The
bounded 1 MiB in-memory prototype is for synthetic verification only. A production
streaming implementation must be separately reviewed for immutable snapshot binding,
memory/size limits and cleanup; never hand a mutable path to an uploader.

Future authorization should prefer `drive.file` if it can create/access the
owner-selected folder and fully attest effective ACLs. Evaluate its actual permission
visibility; insufficient visibility must refuse, never silently broaden OAuth scope.
No OAuth SDK, tokens, refresh tokens or client secrets belong in source/CI. No real
Google calls occur here.

Archives use non-sensitive unique backup IDs and versioned `.gbbk` names. Drive
allows duplicate names and ordinary updates/deletion: createExclusive is a contract
requiring an independently durable atomic reservation ledger and object-ID checks,
not a claim about Drive name uniqueness. Never overwrite/reuse IDs on retry. Partial
uploads are unverified orphans, receive no receipt and need separately authorized
cleanup. Verify returned object identity, folder, completion and byte count; read
bytes back independently and compare SHA-256; recheck permissions; persist receipt
outside ephemeral runner state. A receipt contains ID/hash/size/provider/retention
and marks recovery unverified. It is not a completed recoverability attestation.

Ordinary Drive Restricted sharing provides neither WORM immutability nor guaranteed
deletion protection against owner compromise. Before activation require a separately
controlled recovery copy (ideally independently administered immutable storage),
version/audit monitoring, least-privilege writers, owner-approved retention (1–365
days in prototype), and a deletion hold preserving the last recovery-tested archive
and key. No automated deletion API is provided. Determine exact retention/legal
requirements and compensating-copy access/failure domains with owner. Drive-only
storage without these controls fails the proposed durability contract.

## Bitwarden key-custody and recovery runbook

Owner reports Bitwarden Free created, email two-step login enabled, and its 2FA
recovery code stored offline. These facts are not independently attested. No backup
encryption key exists and no vault integration is implemented.

For each separately authorized real backup:

1. Allocate a non-sensitive unique backup ID and record approved scope/version.
2. Generate a new CSPRNG 256-bit key locally in reviewed private memory. Do not reuse
   test fixtures, derive it from passwords, or pass it through command arguments,
   logs, terminals, GitHub artifacts, repository, clipboard history or CI.
3. Store the key in an owner-controlled Bitwarden Secure Note identified by the
   backup ID, with algorithm/format and recovery instructions. Never put the key
   in Google Drive alongside the archive. Do not enable unattended vault access.
4. Independently recover the note/key through the owner's approved recovery device
   and authenticate the corresponding archive in private scratch. Record only
   non-sensitive evidence that key retrieval and a separate restore succeeded.
   Verify restore counts, dependency fidelity, owner/grant mappings and application
   behavior before declaring the backup durable.
5. Zero key buffers best effort, destroy private scratch/runner, preserve the
   recovery-tested archive and key under the agreed retention/deletion hold.

The **Bitwarden 2FA recovery code is not the backup encryption key** and cannot
decrypt an archive. It may help recover second-factor access but cannot replace a
lost master password or decrypt a vault without the necessary vault credentials.
For lost master password, follow owner-tested Bitwarden recovery arrangements;
do not assume Free provides account/master-password recovery. Keep an independently
controlled offline emergency kit per owner policy and test its accessibility.
A lost per-backup encryption key makes that archive unrecoverable unless a verified
separate escrow copy exists. Never delete the last usable archive/key pair while
replacing or rotating custody. Vault and email account compromise are separate
threats; assess email 2FA and recovery-device security before activation.

## Unresolved owner/live-verification gates

- Exact Connect-dialog pooler hostname, approved project/role mapping, direct vs
  session choice, actual IPv4 reachability and supported pg_dump/client versions.
- Pooler CA provenance, actual certificate chain/SAN/lifetime and verify-full
  behavior for that hostname. Direct CA validity cannot answer this.
- Legacy schema inventory, complete export scope/privileges/RLS coverage,
  extension/provider dependency and restore-order/ownership fidelity; supported
  auth/storage recovery and consistent separately exported Storage bytes.
- Approved resource sizing, maintenance window, capacity/cost, data handling and
  separate owner authorization for any live connection/export. No migrations yet.
- Real Drive folder/owner identity, complete effective access, OAuth least scope,
  atomic reservation/independent read-back, durable receipt ledger, deletion hold,
  retention and independently controlled recovery copy. Restricted alone fails.
- Owner-generated per-backup key, tested Bitwarden retrieval/emergency recovery,
  and a separately approved isolated recovery rehearsal with acceptance criteria.
- Separate implementation/security review of a production executor and provider
  adapter; keep --backup disabled until all gates are evidenced.

## References and documentation limits

Supabase documentation search on 2026-11-17 confirmed direct connections are preferred
for native commands and session mode is the IPv4 alternative at port 5432 with a
role.project username. It does not establish this owner's endpoint/CA. Public
changelog fetch returned HTTP 403; current changelog review remains unresolved.

- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/platform/ssl-enforcement
- https://supabase.com/docs/guides/platform/backups
- https://www.postgresql.org/docs/17/app-pgdump.html
- https://www.postgresql.org/docs/17/libpq-ssl.html
- https://developers.google.com/workspace/drive/api/guides/manage-sharing
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth

Google/Bitwarden API behavior was not live-attested; related feasibility gates
above must be checked against current official documentation before implementation.
