# Step 3.2D.12 — owner-controlled backup and recovery scope approval checklist

**STATUS: ALL ITEMS PENDING OWNER APPROVAL.** This is a planning artifact, not approval or authorization to export, modify, restore or connect to live resources. No RPO, RTO, retention or cost has been selected. Source-only preparation; maintain `--backup` unconditional refusal.

## Decisions needed before any real backup

| Scope | Evidence known from earlier read-only audits | Proposed recovery requirement | Risk if omitted | Owner decision |
| --- | --- | --- | --- | --- |
| Legacy `public` | 15 tables / 88 columns; 15 PK, 9 FK, 22 indexes; RLS enabled, no policies | Schema, rows, owner/grants, constraints, ACL/RLS and complete verified restore | Business data loss | **PENDING** |
| Application target schema | 23 tables from source migrations 001–016; eight absent tables, 22 missing columns in historical snapshot | Preserve legacy first, then separately reviewed migration rehearsal; no adoption shortcut | Irreversible schema/data drift | **PENDING** |
| Supabase Auth | 27 managed tables in historical catalog; not part of `--schema=public` | Provider-supported restore plan for identities/MFA, versions and recovery behavior; avoid exposing tokens | Users may lose authentication | **PENDING** |
| Supabase Storage metadata | 10 managed tables historically; buckets/objects counts 0 at that snapshot | Compatible metadata/bucket/ACL recovery with version matching | Lost files/permissions | **PENDING** |
| Supabase Storage object bytes | Object bytes never included in pg_dump | Separate provider-supported object backup and integrity reconciliation; recheck if any objects exist | Media cannot be recovered | **PENDING** |
| Realtime | 3 managed tables historically | Confirm what state/config must be reconstructed vs platform-managed | Broken subscriptions/events | **PENDING** |
| Vault | `supabase_vault` extension 0.3.1 installed | Owner-managed secret custody and provider-compatible re-provisioning; **never export vault values in catalog** | Secret loss or exposure | **PENDING** |
| Database roles/grants | Public owned by postgres; service_role has explicit privileges; managed owner roles exist | Map owners, memberships, least privilege, ACL and defaults into isolated restore without copying passwords | Access escalation or failure | **PENDING** |
| Extensions | `plpgsql`, `pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `supabase_vault` installed at audit | Compatible versions and ownership/extension restore order | Restore errors | **PENDING** |
| Provider settings | OAuth, SMTP, DNS, service configuration outside pg_dump | Secret-free inventory and safe manual reconstruction; secrets under separate custody | Nonfunctional services | **PENDING** |
| Application environment | Next.js/Supabase config not captured by logical DB dump | Owner-controlled reconstruction with no secrets in Git or backup documentation | Server cannot start | **PENDING** |

## Recovery objectives — do not fill with assumed values

- [ ] Owner specifies **RPO** (maximum acceptable lost-data window): **UNSET**.
- [ ] Owner specifies **RTO** (maximum acceptable recovery duration): **UNSET**.
- [ ] Owner approves **backup frequency**, maintenance window and write-freeze/consistency needs: **UNSET**.
- [ ] Owner specifies **retention period** and any legal hold / deletion policy: **UNSET**.
- [ ] Owner approves **data classification** and whether public-only recovery is explicitly an accepted partial scope: **UNSET**.
- [ ] Owner reviews provider-supported handling for managed Auth, Storage, Realtime and Vault: **UNSET**.
- [ ] Owner reviews Free-tier limits, capacity, egress and IPv4/TLS endpoints without paid resources: **UNSET**.

## Transport and key-custody gates

- [ ] Confirm exact Supabase Connect-dialog IPv4 session-pooler hostname, role/project association and verified `verify-full` CA/hostname chain; do not assume synthetic certificate equals live.
- [ ] Confirm appropriately scoped, read-only export identity and complete RLS-visible data. Never elevate credentials only to bypass a failed test.
- [ ] Independently verify Google Drive folder ID, owner ID and complete effective permissions (Restricted label alone is insufficient).
- [ ] Approve least-privilege Google Drive OAuth adapter, ciphertext-only streaming upload, immutable-name reservation, upload/read-back hash and durable receipt.
- [ ] Acknowledge Google Drive lacks native WORM/deletion guarantees; approve a separately controlled recovery copy and deletion hold.
- [ ] Select key-recovery and escrow protocol; owner stores independent per-backup AES-256-GCM keys under Bitwarden custody. Two-factor recovery code is not a backup key or master-password replacement.
- [ ] Test key retrieval from a separate approved recovery device without putting key material into CI or chat.

## Restore acceptance / go-no-go

- [ ] Cryptographic archive GCM authentication passes; tampered/wrong-key/truncated files refuse.
- [ ] Independent off-site read-back matches original SHA-256, with receipt persisted outside runner.
- [ ] Isolated restore into separate approved destination succeeds; never restore into source project.
- [ ] Table/column/constraint/index/RLS/roles/dependencies reconcile to approved scope, or exclusions are explicitly documented.
- [ ] Row counts and integrity summaries verified privately, without publishing personal data.
- [ ] Auth/Storage object metadata-and-bytes consistency and required service reconstruction verified using supported procedures.
- [ ] Test critical checkout, catalog, cart, inventory, order review, MFA and admin flows in isolation.
- [ ] Failure/partial recovery is explicitly rejected; no migration approved before recoverable backup evidence and owner sign-off.
- [ ] Later, obtain **separate explicit authorization** for real export, key creation, Drive upload, isolated recovery rehearsal and live migrations. None is authorized by this checklist.

## Deliberate exclusions / unknowns

- No owner-approved exclusions exist.
- No live customer rows, secrets, authentication tokens, vault values or object bytes were read.
- Historical empty Storage metadata is not an assertion about the current project.
- Real backup operator still refuses; no production storage adapter is installed.
- Current live row counts, actual migration ledger, full provider recovery support, quota/immutability and site-wide RTO remain unverified.

**Decision record template:** item; approver; approved/declined/deferred; precise scope; explicit exclusions; RPO/RTO; date; evidence reference. Do not populate until owner decides.
