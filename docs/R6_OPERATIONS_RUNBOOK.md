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
