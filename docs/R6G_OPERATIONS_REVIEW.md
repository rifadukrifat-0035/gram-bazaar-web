# R6G — Operations and CI Findings (Partial)

## Verified infrastructure and implementation scope

- `GET /api/health` is a no-store application liveness probe returning
  `{"status":"ok"}` without querying the database.
- `GET /api/ready` checks the checked-in migration manifest, complete matching
  journal, critical runtime columns/SELECT permissions, valid shipping settings
  and content-object presence through the established DB service. It never
  initializes or repairs data and returns only a boolean. Failures become HTTP 503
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

## Continuation: startup and privacy-safe diagnostics

Next's supported production-server config phase now validates the existing
runtime configuration plus a non-placeholder HTTPS origin, explicit non-default
database identity/password and `sslmode=verify-full`, distinct valid MFA keyring
and optional bounded enrollment invite. It refuses setup/local-data overrides,
public secret-like bindings, TLS verification disablement and DSN parameters
that could override the checked identity, host or bounded pool settings. CA/key
file references remain operator-controlled server settings. Shape checks do not
prove entropy, domain ownership, custody or actual database grants. The dedicated
marker-owned disposable E2E environment is retained; a flag alone cannot opt out.
Builds stay offline and do not require actual runtime secrets.

An attempted instrumentation-hook check was rejected during actual testing:
this Next version caught its thrown error and kept the server process alive.
No hook is shipped. The production-server config phase exits 1, and the CI
refusal probe verifies no successful HTTP liveness response and no canary leak.
Next prints an optimistic Ready banner before loading configuration; operators
must use HTTP readiness, not that banner. Existing CSP/header assertions remain.

API responses receive a new server UUID request ID, ignoring caller-provided IDs.
Optional `APP_LOG_EVENTS=true` emits only event type, generated ID, coarse static
route group, status and bounded duration. Logs omit URL/query, record/user IDs,
headers/cookies, IP, body, SQL and exception text. It is off by default, adds no
remote SDK, and does not replace a host's separate access-log/privacy review.
Do not enable collection until retention, custody and alert routing are approved.

Readiness is schema/configuration compatibility, not complete role/RLS,
row-level business readiness, capacity or provider health certification. Content
publication correctness still needs merchant review. Production-only npm audit
after the new dev tooling reports zero vulnerabilities; the full audit retains
the eight documented moderate development-tool findings.

Clean `npm ci` reproduced the lockfile (378 packages, 7s) and emitted an actual
ESLint 9.39.5 unsupported-version deprecation warning. This is a tooling
maintenance gate alongside the minimatch findings, not a production-only audit
failure. Review a supported Next/TypeScript-eslint-compatible tooling upgrade;
do not hide the warning or apply the audit's incompatible Next-config downgrade.
Installed Next-config permits ESLint >=9 and TypeScript-eslint permits 10, but
the retained react 7.37.5, jsx-a11y 6.10.2 and import 2.32.0 plugins declare
ESLint peers only through 9. A blind major bump would violate those contracts;
coordinated upstream-compatible remediation remains open. No peer-check bypass.

Final schema-drift review additionally checks authentication and catalogue
tables without reading rows. A renamed users table cannot yield ready=true.
Real built HTTP returns 200/true on the owned initialized PGlite fixture and
503/false/no-store for an unreachable synthetic loopback PostgreSQL target.
The CI HTTP fixture now asserts positive readiness before login. No schema,
real credentials, operational grants or production setup were changed.
