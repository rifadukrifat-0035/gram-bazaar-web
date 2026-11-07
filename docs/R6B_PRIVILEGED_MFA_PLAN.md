## Current continuation status — 2026-11-07

The historical implementation notes below are superseded where they say the
keyring is unpublished: active/previous AES-GCM decryption and v2 recovery
hashes are in owner-CI-verified baseline `6a96a3f`. The continuation adds
complete-visibility snapshot diagnostics and tested account-lock ordering for
rotation and revocation races. See `R6B_KEY_ROTATION_RUNBOOK.md`,
`R6B_OWNER_RECOVERY_SAFETY.md` and `R6_CONTINUATION_REVIEW.md`. Operational
retirement, total-factor-loss replacement and real custody/provider approval
remain blocked; no password-only fallback is provided.

---

# R6B — Privileged MFA, Sessions and Recovery

**Source implementation:** PARTIAL / INDEPENDENT RELEASE REVIEW REQUIRED.
Source files: `lib/mfa.ts`, `lib/auth.ts`, `lib/api/handlers.ts`,
`migrations/011_r6_privileged_mfa.sql`,
`components/admin/AdminLogin.tsx`,
`components/admin/SessionManager.tsx`.
This is a development branch; no real production factor/key was provisioned.

## Implemented design

- Owner, admin, orders and inventory roles require password + independently
  verified TOTP (or a previously generated one-time recovery code) in normal
  `NODE_ENV=production`. Password-only historical sessions, role-upgraded
  customer cookies and pre-MFA cookies fail the server-side role check.
- A privileged password verification issues only a five-minute, HttpOnly,
  SameSite=Lax `gram_mfa_challenge` token, hashed in the DB. It does not
  create a privileged session. After MFA verification the server atomically
  consumes the challenge, advances the per-user TOTP step or deletes a recovery
  code, and creates a new short-lived verified admin session. Existing
  password hashes and customer login/guest COD remain supported.
- TOTP uses RFC 6238-style HMAC-SHA1, 30-second time step and six digits,
  accepts at most one adjacent clock window, and prevents reuse of an accepted
  counter using a locked `last_step` field. Secrets are random and encrypted
  at rest using AES-256-GCM with per-user AAD.
- `MFA_ENCRYPTION_KEY` must be **64 hex characters / 32 random bytes** in
  approved server-side secret storage. Missing or malformed keys deny staff
  sessions; never replace with a committed/static production key.
- First enrollment requires BOTH password preauthentication and a separate
  32+ character ASCII `MFA_ENROLLMENT_CODE` delivered securely by the owner.
  Re-enrollment of already active MFA is not allowed through this route.
- Ten 160-bit recovery codes are generated once at enrollment. The DB stores
  only keyed SHA-256 HMACs; use consumes the code atomically with issuing the
  verified session. Sensitive codes are never written to audit logs.
- The accessible admin login UI supports enrollment, OTP/recovery verification,
  and one-time recovery display. Authenticated staff may list/revoke their own
  session hashes or sign out of all devices. Logout-all also invalidates
  pending challenges.
- Production's validated E2E isolation exception retains legacy password
  login only inside a verified marker-owned disposable PGlite harness for
  regression coverage. `R6_FORCE_STAFF_MFA=true` activates MFA even inside
  a *separate* explicitly isolated browser test. No real DB URL is accepted.

## Tests and evidence

- Crypto tests: AES-GCM nonce/key/user binding, tamper rejection, RFC 6238
  sample, TOTP replay, recovery-code hashing, enrollment invite validation.
- Isolated API tests: pre-MFA admin denial, customer authentication, owner
  enrollment, recovery-code consumption/replay, missing key, all privileged
  roles, upgrade to staff, session revocation, password-only cookie denial,
  and adversarial concurrent consumption.
- A separately configured marker-owned browser suite exercises actual
  onboarding/verification/recovery UI. The first dedicated browser run (22)
  reached the final replay-error UI but failed due a duplicate Playwright
  `role=alert` selector. The selector was corrected in commit `8f10d91c`;
  read run 23's actual result for the complete gate.
- Last fully successful historical full E2E: 96 pass, 6 intentional skips
  on SHA `cca2f0fc`, run 42261720880.
- Disposable PostgreSQL CI checks R6 MFA tables/RLS and simultaneous
  recovery-code use in a network-disabled synthetic database.

## High-risk work NOT complete

1. Real production identity and secure key-store provisioning, enrolling and
   recovering all existing privileged users, owner-controlled break-glass
   without a permanent password-only bypass.
2. Safely rotating encryption keys without losing enrolled factors, secure
   factor replacement, old-factor reauthentication, and factor-loss procedures.
3. Independent threat modeling, anti-phishing review, real deployment/RLS role
   checks, trusted-device review, performance and assistive-technology testing.
4. Merchant approval for a rollout with backup/restore and a controlled
   maintenance/access recovery window.

**Do not deploy or enable this branch on live commerce until all of the above
and an independent security sign-off are complete.**

## Added after the initial MFA implementation — 2026-11-07

- **Actual feature:** `auth/mfa/recovery/regenerate` requires a fully
  verified privileged session, password and an unused six-digit TOTP.
  It transactionally reissues ten one-time recovery codes, revokes all
  prior staff sessions and pending challenges, creates a new verified
  session and records a non-sensitive audit event. Staff UI includes
  responsive bilingual recovery controls and one-time display.
- **Evidence:** https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42308293749,
  source `e9ec12b4`, 140 Unit/API, 112 full browser passes, MFA browser,
  focused E2E and offline PostgreSQL job all passed.
- **Security-review finding:** Existing `MFA_ENCRYPTION_KEY` also keys
  recovery-code HMACs. An unsafe in-place key swap could invalidate all
  unused recovery codes and enrolled TOTP ciphertext. No active-key/previous-key
  staging or safe key-retirement feature is yet integrated into the tested
  branch. Owner-controlled recovery from total factor/device loss remains
  manual and must not use a permanent password-only bypass. An experimental
  keyring exploration is **unpublished and unverified**.
- Before future rotation, design/test staged decryption, unmistakable
  recovery-hash key identifiers, atomic credential/session invalidation,
  full-database preflight under the real role, owner break-glass,
  backup/rollback and recovery-code reissue. Never activate by merely
  changing an environment secret.
