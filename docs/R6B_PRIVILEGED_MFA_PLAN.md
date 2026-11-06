# R6B — Privileged MFA & Recovery: Implementation Plan (Not Implemented)

**Status:** HIGH PRIORITY / BLOCKED. The app currently uses password + session
authentication; adding an OTP helper alone is not MFA. No new customer or staff
authentication protection is claimed by this document.

## Required security boundary

- Cover **owner, admin, orders and inventory** roles consistently; customer
  accounts may use separate policies. Privileged routes must reject incomplete
  second-factor sessions, including existing cookies from before the rollout.
- Use a two-phase session: password authentication creates a short-lived,
  limited pre-MFA challenge. Grant normal admin API roles only after successful
  second factor verification. No fallback to password-only admin routes.
- Preferred phishing-resistant WebAuthn/passkeys where feasible; if supporting
  authenticator-app TOTP, use time windows, replay-counter fencing, constant-time
  verification, per-account and aggregate challenge rate limits.
- Secrets must be encrypted at rest using a separately provisioned key in
  secret management, never in Git. Recovery codes must be randomly generated,
  salted/keyed-hashed, individually consumed **once** in an atomic transaction,
  and shown only at enrollment.
- New enrollment, recovery, factor replacement and factor removal require
  re-authentication, audit events, session revocation, and a documented
  owner-controlled break-glass procedure. Never implement email-only MFA
  downgrade or store/send raw secrets in logs/analytics.
- UI must cover enrollment, verification, backup codes, expired/replayed code,
  lost-device recovery, bilingual messages where relevant, keyboard access
  and small mobile layouts without leaking factor state.

## Safe order of implementation

1. Threat-model privileged session lifecycle, backup-factor/key rotation and
   factor enrollment. Choose encryption/key management before migration.
2. Add additive MFA and restricted-session migrations with least-privilege
   access and atomic per-user replay/recovery-code state.
3. Implement verified factor algorithms and a fail-closed authorization
   boundary for every privileged endpoint, including existing sessions.
4. Provide independently validated enrollment/verification/recovery screens,
   tests and operational access-recovery procedures.
5. Test valid/invalid/replayed TOTP, parallel recovery-code consumption,
   stolen/pre-MFA/expired sessions, cross-role access, rate limiting and
   deployments without keys. Do not use external SMS/paid services.
6. Only after explicit merchant authorization, provision secrets and plan a
   recoverable migration to production. This remains an unmet R6B gate.

## Evidence and release policy

Full isolated E2E passed at SHA `8842db98`, and offline PostgreSQL migration/
restore checks passed at SHA `7f20eb6`; neither includes privileged MFA.
No release, merge or production login-policy change is approved.
