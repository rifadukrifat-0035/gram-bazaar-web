# R6B — Staged MFA Encryption-Key Rotation & Owner Lockout Prevention

**Release gate: BLOCKED.** This is a development-only operational design.
It does **not** provision, rotate, test, or connect to real production keys,
accounts, Supabase projects, cloud secret stores or paid services.

## Security invariants

- `MFA_ENCRYPTION_KEY`: 64 hex characters encoding 32 random bytes held in
  the host's approved secret vault. It encrypts the AES-256-GCM TOTP factor
  and keys staff recovery-code HMACs.
- `MFA_PREVIOUS_ENCRYPTION_KEY`: optional **temporary** 64-character hex
  predecessor, only during an authorized staged maintenance migration.
  Equal/invalid old and new keys fail closed. Remove it only after every
  factor and remaining recovery code is verified to be migrated.
- First login enrollment creates a new factor under the active key.
  Recovery-code versions with a non-secret key fingerprint distinguish new
  key HMACs from older unversioned records, which remain valid only while
  the appropriate key remains available.
- A fully MFA-verified session is denied if the stored factor is not
  decryptable under the configured active/previous keyring. A valid-looking
  environment key is **not** sufficient to grant privileged access.
- An enrolled staff member can use their current password plus an unused
  authenticator TOTP to regenerate recovery codes. The transaction reencrypts
  the factor under the active key, replaces all old HMACs, revokes sessions
  and pending password challenges and issues a new verified session.
- This does **not** provide recovery when the sole authenticator is gone and
  all existing recovery codes are lost. There is intentionally no universal
  password-only fallback; a separate, independently approved break-glass
  mechanism is still required before release.

## Approved future operation — NO EXECUTION AUTHORIZED

1. Merchant authorizes a particular maintenance window and names two
   authorized operators, backup custodians, key escrows and emergency
   contacts. Define success criteria, rollback, staff attendance and owner
   key recovery. Require a separately tested restorable DB backup with
   complete MFA table coverage and encrypted off-site access.
2. Independently verify and record the total counts of enabled staff
   factors, pending factors and unspent recovery-code hash rows under an
   authorized **complete-visibility** DB role. Confirm orphan/pending
   factors, missing staff accounts and any revoked access; query/scan all
   relevant rows, not an RLS-limited subset.
3. Generate the new 32-byte key only in approved production secret
   management. Temporarily configure **new active + old previous** through
   a coordinated, rollback-capable deployment. Never put either key in
   Git, CI logs, support tickets or chat. Do not use the synthetic CI keys.
4. Under an approved authenticated session, each owner/admin/orders/
   inventory operator signs in and proves their *current password* plus
   an unused TOTP in the recovery regeneration UI. They securely copy
   the new one-time codes; all old codes and sessions are revoked. Lost
   factors or unresponsive staff **block full retirement**.
5. Immediately before retiring the predecessor, inspect a consistent
   all-row snapshot: every stored factor must decrypt with the **new**
   active key; every unspent recovery hash must carry that new key's
   version marker. The pure `mfaKeyRetirementStatus` helper counts
   blockers but **cannot verify that its input arrays cover the whole DB**.
   Independently cross-check full SQL row totals, RLS/grants, disabled
   users and pending enrollment state; do not rely on the helper alone.
6. On any nonzero blocker, invalid keyring configuration, unexpectedly
   missing owner, lack of recoverable backup, key audit mismatch, uncertain
   provider state, or failure of independent approval: STOP. Keep the
   predecessor securely retained; do not force account resets or delete
   recovery rows to manufacture a passing gate.
7. Only with explicit owner approval and evidence that **all** factors and
   outstanding codes are migrated, remove the previous key from the
   authorized secret store. Verify under HTTPS staging that owner and
   staff MFA login, recovery, session revocation and controlled rollback
   work, including a deliberate wrong-key fail-closed check.
8. Preserve redacted audit events and operational evidence, then destroy
   old secrets only according to the merchant's independently approved
   retention/incident policy. Do not publish or deploy solely because
   isolated tests pass.

## Tested vs untested guarantees

Synthetic tests exercise AES-GCM user binding and tamper resistance,
old-key fallback, versioned HMAC candidates, recovery regeneration,
session/challenge revocation, and the key retirement predicate.
They run only on test-owned PGlite (plus separate PostgreSQL CI).

**Not yet tested or approved:** live vault rotation, independent
credential escrow, real Supabase role/RLS, owner lockout and loss of all
factors, timed multi-worker rollout, protected restore, independent audit,
and a production staging drill. A clean CI result is not an authorization
to start these steps.

## Continuation: complete-visibility snapshot (implemented, local fixtures only)

`GET /api/admin/security/mfa-retirement` is owner-only, no-store and returns
counts/blockers only. `inspectMfaRetirement` opens a dedicated repeatable-read,
read-only transaction, sets `row_security=off` (which raises/rejects filtering;
it does **not** bypass RLS), and refuses active RLS or incomplete access for
users, factors, unused codes and challenges. It cross-checks all-row totals
against bounded reads. Over-capacity/failed/configuration checks return
`eligibleSnapshot:false, coverage:unverified`, never an empty passing report.

Coverage includes every `staff_mfa.secret_ciphertext`, even disabled accounts
and expired pending factors; every `mfa_recovery_codes.code_hash`; all live
sign-in challenges; and enrollment of every owner account. Current-key tags
must have the complete expected hash format. The current encrypted-storage
inventory is migration 011; any future factor/pending-secret storage requires
an updated coverage implementation and tests before retirement claims.

**`eligibleSnapshot` means only that this declared storage inventory passed at
one consistent snapshot.** It is not approval to remove a vault key. A native
PostgreSQL test deliberately commits a new old-key factor after the snapshot:
the current report stays internally consistent and the next report blocks.
Drain old workers and fence credential writes before the final separately
approved operation. Backup/escrow, actual owner login and device access,
provider role visibility, timing, maintenance and rollback remain external gates.
Never give the web runtime BYPASSRLS merely to obtain this diagnostic. An
intended restricted runtime may correctly return unverified; an independently
approved complete-visibility maintenance role is still required operationally.

Local tests: `tests/r6-mfa-retirement.test.ts` and the owned network-disabled
`scripts/verify-r6-identity-postgres.mjs`. They verify disabled/pending factors,
legacy/malformed codes, owner enrollment, active challenges, missing keys,
owner-only access, schema-denied/RLS-filtered roles and concurrent snapshots.
No actual key was retired and no provider or persistent database was queried.
