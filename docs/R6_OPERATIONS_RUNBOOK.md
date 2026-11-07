# R6 Operations — Safe Prelaunch Runbook

## Current state

This branch is for development verification only. The production website has not
been deployed by this task. The persistent Supabase database was not touched.

## Before authorizing database work

- Obtain the owner's express approval for the target environment and scope.
- Confirm the actual database project, role, connection mode, security controls,
  network allowlist and backup policy without posting secrets in chat or Git.
- Make a verified restorable backup before schema updates.
- Restore into a **disposable** PostgreSQL instance first; check migration
  sequence, row counts, integrity, key business aggregates and role access.
- Run the versioned SQL migration process from only one writer, and monitor
  locks and application compatibility during any authorized future upgrade.
- Never test restore scripts against live data or delete business records as a
  rollback technique.

## Release operations checklist

- Configure a verified HTTPS `SITE_URL` and validated PostgreSQL `DATABASE_URL`;
  never set `ALLOW_LOCAL_DB=true` in deployed production.
- Production start refuses placeholder domains, default privileged DB users,
  missing/weak MFA key shapes, setup/local-data variables and TLS downgrade.
  Use a reviewed application role and `sslmode=verify-full` with approved CA
  trust. DSN query options are limited to SSL certificate/mode, connect timeout
  and application name; identity/host/pool-timeout overrides are refused.
- Keep setup credentials and all secret-like `NEXT_PUBLIC_*` bindings absent
  from the runtime. Startup checks do not replace reviewing the build inputs
  before Next embeds public variables. No real key provisioning is authorized.
- Readiness requires the complete matching migration journal, critical columns
  and shipping/content settings. A live empty database is not ready. Neither
  probe creates schema or seeds. Do not use Next's early Ready console banner
  as a health check. Configure actual host probes only after approval.
- Use secure secret storage, not committed `.env` files.
- Confirm all published claims, pricing, stock, delivery rates, contacts and policies.
- Explicitly approve hostname/subdomains before expanding HSTS scope.
- Require CI, isolated E2E, reviewer approval and monitored staging checks.
- Enable deployment only after owner sign-off. Keep mail, SMS, payments and
  courier writes disabled until provider requirements and credentials are
  approved.
- On incident: stop risky writes, preserve logs without PII/secrets, take a
  backup, diagnose in isolation, and use approved forward recovery/rollback.

## CI evidence

The GitHub workflow checks TypeScript, ESLint, Unit/API tests and safe build.
It also runs Playwright against the existing `scripts/e2e-server.mjs` isolation
guard, not a persistent or remote database. Verify the exact run conclusion,
test counts and skipped tests before considering a release gate satisfied.


## Privileged MFA — prelaunch security checklist (not activated)

- Store `MFA_ENCRYPTION_KEY` (32 random bytes encoded as 64 hex chars) in
  the hosting provider's encrypted server-side secrets; never in Git or chat.
  Keep an encrypted offsite recovery copy under owner-controlled procedure.
- Provision `MFA_ENROLLMENT_CODE` as a distinct high-entropy 32+
  character ASCII secret in approved secure storage and convey it through
  a separate trusted channel to the intended staff account holder.
  Rotate/revoke it after onboarding; treat it as sensitive.
- In deployed production, staff password-only legacy sessions do **not**
  satisfy the new `mfa_verified_at` server-side requirement. Enroll owner,
  admin, orders and inventory users in an explicitly approved migration window.
  Confirm secure recovery and device replacement before enforcing access.
- Missing/malformed MFA keys now refuse the whole strict production configuration
  at startup and production API/DB boundaries, including warmed pools; restore
  approved configuration before expecting even guest/API availability. A shaped
  but cryptographically wrong key denies staff factor/session authentication; it
  is not a password-only fallback. Never use a public/static fixture key.
- `R6_FORCE_STAFF_MFA` and `R6_MFA_BROWSER_TEST` exist for **isolated
  validation**, not as deployment toggles. Test-only keys in the E2E harness
  are not suitable for real accounts.
- Recheck active sessions and pending MFA challenges after account changes,
  factor enrollment/replacement, owner recovery and key rotation. Preserve
  PII-safe security audit events.
- Independent human sign-off and provider-specific emergency recovery remain
  mandatory before launch.

## Customer privacy operations (review queue only)

- Pending correction/deletion requests are recorded without erasing data.
  Approve retention rules, identify linked orders/tax/audit records and
  define a verified, reversible dry-run process before implementing erasure.
- Protect exported customer JSON files locally; never attach them to
  public support tickets or analytics. Do not collect a real customer's
  data to test the feature.

## Supabase Free-plan recovery prerequisite (research only)

See [the Supabase-specific backup/RLS/restore checklist](R6C_SUPABASE_RECOVERY_CHECKLIST.md).
The provider does not include dashboard-accessible daily backups as a
Free-plan entitlement. Its November 2026 FAQ says some Free project backups
may exist and become accessible *after* a paid upgrade, but this is not a
reliable no-cost restore plan. Require an approved, tested manual encrypted
backup schedule and off-site retention; do not buy PITR or upgrade plans.
The current local PostgreSQL Docker rehearsal is not a provider restore.

## R6B verified recovery-code replacement (not production activation)

On the current feature branch, authenticated privileged staff may reissue their
recovery codes only with the *current password* and an unused six-digit TOTP,
from an already MFA-verified session. The database transaction invalidates all
previous recovery codes, every old session and pending MFA challenge and
creates a new verified session. Codes are returned one time in the browser.
If the response is lost, the current TOTP device is still needed to log in;
there is no password-only reset. Owner-controlled lost-device rescue and
key rotation must be approved separately.

**Danger:** the same MFA encryption key currently protects encrypted TOTP
secrets and HMAC recovery-code storage. Do not change it in production
without a separately verified keyring/re-encryption/recovery migration.
A key change without proper rollout can lock out every staff account.
Historical code already authenticates correctly only under its configured
key; no keyring experiment is considered release-ready.

The reconciled baseline now contains locally and CI-tested staged active/previous
key compatibility and a complete-visibility read-only retirement report; the
historical single-key implementation warning above is not its current source
status. Use `R6B_KEY_ROTATION_RUNBOOK.md`. No operational retirement, real factor
replacement, custody procedure or lost-all-factors recovery is authorized by
that source evidence or by the owner diagnostic UI.

## Offline CI secret-scanning gate — 2026-11-07

New `scripts/scan-committed-secrets.ts` executes via the R6 CI
workflow on checked-in source files and blocks certain private env
files, PEM keys and recognized provider tokens without echoing
secret values. It passed along with 142 Unit/API and the full
desktop/mobile regression suite on CI run 42310238938. It does **not**
scan historical Git commits, runtime provider secret stores or
the entire dependency graph. Require a separate human/authorized
historical scan, supply-chain review and deploy-time secrets audit.
