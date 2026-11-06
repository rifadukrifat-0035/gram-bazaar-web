# R6G — Operations and CI Findings (Partial)

## Verified infrastructure and implementation scope

- `GET /api/health` is a no-store application liveness probe returning
  `{"status":"ok"}` without querying the database.
- `GET /api/ready` performs `SELECT 1` through the established DB service
  and returns only a boolean. Database failures are suppressed into HTTP 503
  `{"ready":false}`. Neither probe returns connection details, PII or SQL.
- Both routes pass through the same runtime configuration validation as other
  API routes: they do not weaken production HTTPS/DB guardrails.
- GitHub workflow: read-only token, locked `npm ci`, typecheck, ESLint,
  isolated production build, Node Unit/API, focused and full Playwright,
  a separate offline PostgreSQL 17 upgrade/restore container job.
- Latest results belong in `docs/R6_PROGRESS.md`; the presence of source
  code and tests is not evidence of passing CI until the job concludes.

## Deployment/operational blockers

- Actual health probes behind a real reverse proxy/HTTPS/hosting platform
  are not verified. Configure provider health checks only after authorization.
- PII-safe log retention, incident thresholds, alert transport and escalation
  remain merchant decisions. No monitoring account was provisioned.
- `main` remains intentionally unprotected: the owner must approve a GitHub
  ruleset requiring passing checks, PR review and disallowing force pushes.
- Hosting role, Supabase backups/RLS and disaster-recovery RPO/RTO require
  separately authorized provider verification. No production writes allowed.

This document is an internal engineering review, not independent security
certification or a launch approval.
