# Gram Bazaar — Step 3.2D.14 recovery scope owner decisions

**Status: OWNER APPROVED MINIMAL-COST DESIGN DIRECTION; implementation-specific choices and execution remain pending.** Reviewed 2026-11-19. Source-only document. Branch `feat/step-3-2d14-recovery-scope-decisions-20261119` based on `1f377f4864a8c7819ad8462d8a5b74e8bb06bcaf`. Preserve `--backup` refusal; no live operations authorized.

The preceding checklist [Step 3.2D.12](STEP_3_2D12_RECOVERY_SCOPE_APPROVAL.md) remains authoritative for detailed transport, key custody, and go/no-go controls. This record narrows the owner decisions and documents current provider feasibility. Owner's 2026-11-20 zero-cost/manual-first design direction is recorded in the later addendum. Numerical objectives and execution approvals remain unset.

## Provider documentation checked 2026-11-19

- [Supabase Free-plan backup FAQ](https://supabase.com/kb/faqs/platform/free-plan-backups): Free plan does **not** provide automatic daily project backups; advises manual CLI exports. Pro or higher for scheduled daily provider backups. Provider behavior is not a substitute for a separately verified operator backup.
- [Supabase database backups](https://supabase.com/docs/guides/platform/backups): Free projects should export and store off-site. Database backups omit Supabase Storage **file bytes**, even if database metadata is present.
- [Production checklist](https://supabase.com/docs/guides/deployment/going-into-prod): Free plan project may pause for inactivity; downloadable provider backup unavailable for Free.
- [Supabase CLI backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) and [Auth-user migration](https://supabase.com/kb/troubleshooting/migrating-auth-users-between-projects): managed Auth migration/restore is an independent provider-specific process requiring a rehearsed compatible path.
- [Restore to a new project](https://supabase.com/docs/guides/platform/clone-project): Storage objects/settings are not automatically copied as part of the project clone.
- [Supabase pricing](https://supabase.com/pricing) and [database sizing](https://supabase.com/docs/guides/platform/database-size): Free quotas, disk/compute/egress and concurrent-project allocation must be confirmed at the time of a real rehearsal; no paid assumption, no new project created.

Provider documentation is not confirmation of the **current user's** quota or current data volume. No Supabase project query was executed for this review.

## Decision table — every status PENDING

| ID | Owner decision | Proposed safe default for discussion, NOT approved | Evidence / constraints | Status |
| --- | --- | --- | --- | --- |
| S01 | Scope: application `public` schema and **all** rows | Include tables, rows, owned objects, defaults, PK/FK/checks/indexes, RLS and verified grants | Historical live audit: 15 tables, 88 columns; expected source migration catalog: 23 tables, 182 columns. Existing-data definitions and live migration ledger still unknown | PENDING |
| S02 | Supabase Auth identities and login continuity | Include via provider-supported, isolated Auth migration + controlled secret/config reconstruction; test login and MFA | Not included in `--schema=public`. Do not export live identities before independent authorization | PENDING |
| S03 | Supabase Storage metadata **and bytes** | Include bucket ACLs, object listing/versions where applicable and separately retrieved file bytes | Historical buckets/objects were zero; cannot treat as current. DB dump alone insufficient | PENDING |
| S04 | Realtime | Reconstruct required configuration and test subscription/notification paths; include managed data only when official supported procedure exists | Managed service recovery may not be equivalent to raw SQL restore | PENDING |
| S05 | Vault | Secret-free inventory, owner-reprovisioning and extension compatibility; never put vault ciphertext/key/plaintext in Git/notes | Secrets and root-key portability are platform-dependent | PENDING |
| S06 | Database roles, schemas, extensions | Preserve effective least privilege/ACL/default-privilege mappings and extension version compatibility | Raw role passwords and platform-owned secrets not in project backup | PENDING |
| S07 | Provider/application settings | Owner-controlled inventory of Auth providers, SMTP, DNS, URLs, environment variable **names only**, webhooks and policies | Secure values excluded from Git, CI logs and chat | PENDING |
| O01 | Recovery Point Objective (RPO) | Candidate **24 hours**, assuming owner is willing to lose at most one day's writes; achieving this requires a proved backup cadence | No Free-plan automatic daily backups; unmet if job fails or writes continue without backup | PENDING |
| O02 | Recovery Time Objective (RTO) | Candidate **48 hours**, expressly unverified until time measured on full restore | Availability of separate free isolated restore destination and data volume unknown | PENDING |
| O03 | Backup frequency | Candidate daily **owner-supervised** export after launch; before any live migration require fresh, independently verified backup | Daily manual operations cannot be silently equated with automated reliability; never add workflow with live credentials without separate authorization | PENDING |
| O04 | Retention | Candidate **7 daily + 4 weekly** independently encrypted generations, subject to actual free storage quota, customer-data obligations and re-keying policy | Google Drive is not WORM/immutability; independently controlled second copy needed | PENDING |
| O05 | Data consistency | Quiesced/write-frozen application for critical pre-migration snapshot, or separately validated transactionally consistent capture under approved design | Auth, database rows, and object bytes require cross-service consistency contract | PENDING |
| O06 | Storage location and deletion protection | Ciphertext-only Google Drive + separately controlled second copy, private access review, full read-back hash and receipts | Google Drive private folder alone not deletion-proof; no Drive connection authorized | PENDING |
| O07 | Encryption key custody | Unique independently generated key per backup; owner-held Bitwarden custody; practice independent key recovery | Never generate or handle owner keys in CI/chat without approval | PENDING |
| O08 | Free-only policy | **Mandatory hard constraint**: no paid plan, optional paid extension, paid IPv4 addon or paid recovery target | Some stronger recovery guarantees may not be achievable under Free; record gaps rather than silently substituting paid tools | PENDING |
| O09 | Deliberate exclusions | **None approved**. Every excluded managed service or object requires a separately signed risk acceptance | Public-only dump must not be labeled complete recovery | PENDING |
| O10 | Restore acceptance | Fresh offsite read-back, GCM verification, isolated recovery, schema+row integrity, critical business paths (login/MFA, checkout, stock, order/admin, object serving), measured RPO/RTO | Synthetic tests do not demonstrate real-data restorability | PENDING |

These example objectives are **negotiation candidates, not facts or agreed service levels**. If the owner needs lower RPO/RTO, specify it and recheck free-only feasibility before approval.

## Minimal owner decision packet

Owner must explicitly answer, without submitting secrets:

1. Required recovery coverage: **all** application data, Auth, product images, service settings and critical operations, or named exclusions with accepted loss?
2. Maximum permissible data loss (RPO): 1 hour / 6 hours / 24 hours / custom. A lower RPO may require operational complexity not supported by current free-only architecture.
3. Maximum permissible downtime (RTO): 4 hours / 24 hours / 48 hours / custom. All are unverified until rehearsal.
4. Retain backups: 7 days / 30 days / 90 days / custom, with storage usage measured before adoption.
5. Backup cadence: owner-supervised daily / weekly / event-triggered plus pre-change snapshots. Do not equate a proposed schedule with running automation.
6. Separate copy and key custody: accept independently controlled second ciphertext copy, Bitwarden custody, and documented key-recovery exercise?
7. Do you accept any services or objects being **non-restorable** with free-only tools? Default is **NO exclusions**, pending formal decision.

Record replies only as choices, never infer from silence. Approval of these design objectives **does not authorize** live SQL, exporting user data, secret access, real backup, Auth export, Storage API access, Drive upload, key generation, new project creation, deployment or migration.

## Explicit gates before later actions

**G0** Owner approves target scope, recovery objectives, exclusions and provider constraints.
**G1** Source-only implementation review including IPv4-compatible exact host, verify-full CA provenance, backup threat model and provider-specific Auth/Storage procedures.
**G2** Separate authorization for a real encrypted export, off-site transport and owner key custody.
**G3** Independent receipt/read-back and isolated restore with measured RPO/RTO and integrity acceptance; verify free quota/destination.
**G4** Separate owner authorization for production migration after G3 succeeds.
**G5** Protected staging and full quality/security CI, including unresolved GHSA-fc5q-39xc-vjpf.

## Verification and provenance

For D.14 only: GitHub source file read, official public provider documentation review, and source documentation commits. No full CI/test run claimed. The D.13 High picomatch advisory remains unresolved and full quality CI remains unverified. No real backup, application runtime change, network access to Supabase account, credential or cloud mutation.

## Owner direction received 2026-11-20 — zero-cost, prelaunch, low-traffic mode

**APPROVED DESIGN PRINCIPLES ONLY:** Owner describes Gram Bazaar as prelaunch/very early stage, with possibly 5–7 visitors per week or fewer, no intention to invest in infrastructure now, and requests a multipurpose design that is minimal today and expandable later. This is **not** approval of a real export, backup, live connection, storage account access, migration, deadline, RPO/RTO or specific retention count. The earlier candidate 24h RPO, 48h RTO and 7 daily + 4 weekly copies are explicitly **not adopted**; do not assume daily backup is necessary or feasible. Low visits are not evidence of zero orders or no personally identifying records.

### Phase A — NOW: free, manual-first, preserve irreplaceable data

- Prioritize a **one-time pre-migration, owner-approved, verified encrypted baseline** before any live schema changes, with SHA-256 manifest, independently controlled key custody, off-device ciphertext copy, and a test restore to an approved isolated location. This remains future gated work; **not executed**.
- Until operational backup readiness, **freeze destructive DB changes**, including migration 001–016 against the live legacy project. Continue source-only testing, synthetic PostgreSQL, and other free engineering.
- Free tier pausing is an availability risk, not necessarily data loss. Official Supabase documentation states low-activity Free projects may pause after about a week; do not deploy artificial keep-alive, buy upgrades, or pretend a pause is equivalent to a backup. Owner can resume a paused project through dashboard under provider's current rules.
- Record non-sensitive business setup/config in version control. Keep users/orders/Auth credentials, personal data, keys and secret values out of Git and generated docs.
- No background schedules, automated live DB connections, Google Drive access, secret handling or additional paid/free cloud project setup is authorized.

### Phase B — FIRST REAL ORDERS: event-driven manual snapshots

- After backup implementation has separately passed the real restore gates, propose a **manual verified backup before each production migration, sensitive configuration change, or major import**, and at a cadence tied to **actual data-loss tolerance and real order volume**.
- For very small order volumes, discuss weekly owner-supervised backup **as a candidate** only. If orders/customer data arrive between backups, a weekly snapshot can lose all intervening orders. Export/checkpoint immediately after material order batches **only after approved secure workflow exists**; never use a plaintext spreadsheet as an unsanctioned backup of customer records.
- Choose modest generation retention once measured archive sizes and free storage caps are known. A suggested starting discussion is **two recent independently restorable encrypted generations** and one pre-change baseline; this is a capacity hypothesis, not an approved deletion/retention policy. Do not delete the only good copy.
- Auth, Storage object bytes, Realtime/Vault/provider config are **not silently excluded**. Create a provider-compatible recovery procedure for every active service; if zero objects or no feature usage is independently confirmed later, mark scope `currently-inactive / recheck before launch`, never `permanently excluded`.

### Phase C — SCALE TRIGGERS: upgrade only when measurable needs change

Re-evaluate architecture when any trigger is observed:
- First paid order or meaningful personal-data retention.
- Repeated orders/fulfillment transactions or customer-support commitments.
- Backup size approaches free quotas, manual restore is too slow, or recovery drill fails.
- Customer impact from Supabase Free inactivity pausing.
- Additional Storage objects, external integrations, staff accounts, or stricter legal obligations.
- Security patch availability and quality CI security sign-off.

At a trigger, re-negotiate RPO/RTO, frequency, retention, key custody and recovery capacity. Owner still decides on any nonzero spend; the current requirement is **zero cash cost**.

### Recovery acceptance and current unfilled decisions

Maintain fail-closed minimum: authenticated encrypted backups, read-back verification, isolated restore proof, database correctness and roles/RLS, plus Auth/Storage recovery for whichever services are active. Logical public-only backup is **partial** and cannot count as full recoverability.

| ID | Decision | Current status |
| --- | --- | --- |
| P01 | Zero cash spend, low-traffic prelaunch, manual-first and future-scalable architecture | **OWNER-APPROVED DESIGN DIRECTION** |
| P02 | No paid upgrades, no automatic live backup activations or destructive live changes | **OWNER-APPROVED BOUNDARY** |
| P03 | Include all irreplaceable operational data and preserve Auth/Storage provider restore planning | **ENGINEERING SCOPE PROPOSAL; owner has not signed a full inventory** |
| O01 | Numerical RPO | **UNSET** (24 hours not adopted) |
| O02 | Numerical RTO | **UNSET** (48 hours not adopted) |
| O03 | Frequency | **UNSET** (event-driven/manual proposed; weekly candidate only) |
| O04 | Retention and deletion | **UNSET** (7+4 not adopted; avoid deletion until approved and verified) |
| O06–O07 | Drive destination, second copy, encryption-key custody | **PENDING separate owner/system approvals** |
| O09 | Approved exclusions | **NONE** |
| Execution authorization | Real backup, Supabase connection, secrets, upload, restore or migration | **NONE** |

This approved direction authorizes **source-only planning and design**, not real activation. Keep all detailed original checks in this file and in the D.12 checklist. Reassess free-plan limits against current primary docs before launch.

Provider references checked 2026-11-20:
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/billing-on-supabase
