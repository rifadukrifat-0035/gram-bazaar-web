# R6B owner recovery safety and approval packet

Status: implemented login/recovery primitives are locally tested; total-device/
code/key-loss recovery remains **BLOCKED pending an approved operator protocol**.
No production enrollment, reset, key provisioning or recovery was performed.

## What works now

- A current password plus an unused TOTP or existing one-time recovery code
  can finish privileged login. Password-only and pre-MFA sessions cannot
  enter staff APIs. Missing/unusable active/previous keys fail closed.
- Authenticator-based code regeneration requires an existing verified staff
  session, current password and unused TOTP. It reencrypts under the active
  key, replaces all codes and revokes sessions and pending challenges atomically.
- Per-account NO KEY UPDATE locks now coordinate login/challenge operations,
  verification, recovery rotation and logout-all. The session is rechecked
  inside rotation; no old cookie can revive after a winning rotation.
- Native PostgreSQL tests reproduce two original races using the original
  handler only inside an isolated baseline container: different-session code
  rotations deadlock (one HTTP 500), and concurrent MFA verification can leave
  a session alive after logout-all. The corrected account-lock order yields
  one rotation winner/one denial and zero surviving sessions after revocation.
- Full-visibility retirement inspection reports scoped counts and blockers;
  it never changes keys, deletes credential rows or authorizes a vault action.

## Loss scenarios and honest limits

| Scenario | Safe current response |
| --- | --- |
| Lost authenticator; password and unused recovery code retained | Existing recovery login works. Preserve remaining codes and obtain approved factor replacement; current regeneration still needs a TOTP. |
| TOTP works; recovery codes lost | Step up with password + unused TOTP to regenerate codes; existing sessions/challenges/codes are revoked. |
| Old encryption key still escrowed | Keep the staged predecessor until all credentials are migrated and complete visibility/worker-drain/backup gates pass. |
| Authenticator and all codes lost | No password-only emergency endpoint or universal support account exists. Owner identity/custodian approval and a controlled maintenance protocol are required. |
| Encryption keys lost | Passwords cannot decrypt AES-GCM factors or recreate keyed code hashes. Use approved escrow/backup recovery; code cannot safely invent a cryptographic bypass. |
| Wrong key or malformed keyring configured | Deny staff access, preserve data, restore approved secret configuration and inspect the incident. Never disable MFA or impersonate E2E. |

## Concrete decisions required before implementing emergency replacement

1. Name the owner identity proof and two authorized custodians/operators;
   define what independent evidence they must approve and who may reject it.
2. Approve a scoped, expiring, one-account maintenance authorization reference,
   an encrypted restorable backup, key escrow access, a quiet maintenance window
   and a rollback/incident contact. Keep secret values out of chat and Git.
3. Require proof of the old factor/recovery capability where available and
   confirmation of the new device before retiring the old factor. Define the
   last-remaining-code and interrupted-response cases explicitly.
4. A future replacement must serialize per account; bind its challenge to the
   account and old factor version; enforce expiry/attempt bounds; reject replay;
   revoke all old sessions, challenges and codes atomically after confirmation;
   issue new codes once; record only a redacted approval reference in audit.
5. Validate interrupted, expired, simultaneous and wrong-account cases on
   disposable PGlite and real PostgreSQL, including backup restore and owner
   access under the actual intended staging role. Review before activation.

This packet is a proposed control design, not implemented break-glass software
or authority to reset any real account. No automated CLI/operator backdoor is
provided while the owner/custody/identity requirements are undecided. Never
remove MFA rows, set production to test mode or promote a support user to
manufacture a recovery path.

## Read-only owner review controls

The owner sidebar now exposes a keyboard-accessible, collapsed recovery review.
A deliberate refresh reads the existing private retirement snapshot and shows
coverage/review needs with Bengali/English guidance. It explicitly states that
this is not authority for key retirement or account recovery. Other staff do
not see the control; server-side owner authorization remains enforced.

No factor replacement, operator override, password-only fallback, real key
retirement or real recovery operation was added. The dedicated isolated MFA
browser test verifies the actual owner control after enrollment and preserves
its existing recovery/replay checks. Result: 1 pass (6.3s).
