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

## Verified offline scanner — source `4457492c` / 2026-11-07

- `scripts/scan-committed-secrets.ts` checks tracked source using
  `git ls-files --cached` for known private env filenames, PEM secret keys
  and selected provider-token signatures. It is offline and prints only
  file paths and category labels. No matching secret values go to logs.
- `tests/r6-secret-scan.test.ts` uses generated strings only; GitHub's
  `Offline committed-secret pattern gate` executes before regular Node tests.
- Verified run https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42310238938:
  scanner PASS; **142 Node Unit/API PASS**; all TS/lint/build/HTTP,
  dedicated MFA browser, focused/full desktop+mobile E2E and
  disposable PostgreSQL checks PASS. Full browser **112 passes and
  6 intentional R4 viewport skips**.
- **Open:** branch rulesets/PR required checks need owner authorization;
  historical Git secrets, GitHub Advanced Security, dependency scanning/SBOM
  and hosted secret stores are not verified. Alerting and real runtime
  observability still require an approved provider.

## Known October 2026 dependency security floors (offline, narrow)

The current locked dependency versions reviewed on 2026-11-07 are Next
16.4.3, React/React DOM 19.3.1 and Sharp 0.35.5. GitHub-reviewed advisories
released October 2026 identify Next 16.4.0 and below and RSC packages
through 19.3.0 as affected by critical or high-severity RCE/DoS. The
known patched floors are Next 16.4.1, React RSC 19.3.1 and Sharp 0.35.5.
References:
- https://github.com/advisories/GHSA-673q-mjm6-r5xr
- https://github.com/advisories/GHSA-2464-fhr4-w9xw
- https://github.com/react/react/security/advisories/GHSA-xqc2-xf4c-x3h3

The new `scripts/verify-r6-security-versions.ts` checks only these
specific package-lock floors, rejects prerelease/missing entries and
checks separately locked RSC transport packages if present. The quality
workflow runs it fully offline after the tracked secret scan. It does not
consult a vulnerability database or scan transitive packages beyond these
identified thresholds. An independently run, owner-approved full package
audit and repeat review for newly published advisories remain open gates.

## Maintainer-scoped dependency review — continuation

Actual full npm audit: eight moderate findings, zero high/critical. All affected
nodes are development ESLint/TypeScript-eslint/minimatch tooling; production-only
baseline audit had zero findings. Current upstream TypeScript-estree 8.72.1 uses
minimatch ^10.2.2; the advisory affects 7.0.0 through 11.0.0. The audit suggestion
to move eslint-config-next to 15.5.29 is a major downgrade from 16.4.3, and a forced
minimatch 11 override is outside the upstream range. Neither was applied without
maintainer compatibility evidence. Track upstream remediation; do not label the
full audit clean or weaken existing gates. Reviewed Deque axe tooling is pinned
as a development dependency; no runtime provider or paid service was added.
