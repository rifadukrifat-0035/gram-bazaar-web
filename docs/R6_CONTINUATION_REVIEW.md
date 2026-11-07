# R6 autonomous continuation review — 2026-11-07 (Asia/Dhaka)

## Milestone 1: independent source review of reconciled CSP

Base: `6a96a3fdd656a1e9d5736de3dc2c9e0378fde8d6`.
Owner-verified CI: https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42323566026,
both jobs passed, 155 Node/API and 116 full browser passes, six established
skips, dedicated MFA and 16 focused E2E, TS/lint/build/security/PostgreSQL.
This executor's read-only Actions API request remains Forbidden; attribution
is explicit rather than presenting the supplied result as a direct API read.

Reviewed source: `proxy.ts`, `lib/security-policy.ts`, `next.config.ts`, root
layout, catch-all route/metadata, request boundaries, schema imports and
actual browser response headers. Findings:

- Fresh CSPRNG nonce overrides hostile incoming nonce/CSP and trusted locale
  derives from the URL path. Dynamic documents/not-found routes use matched
  request/response policy, private no-store and nonce-aware framework output.
- Script nonce/strict-dynamic, production no-eval, disabled object/base/frame,
  external image/blob compatibility and retained mixed-content controls agree
  with the source. Style attributes remain a scoped compatibility exception.
- New adversarial browser cases prove soft navigation and RSC/prefetch retain
  working locale/cart/modal state with no CSP violations, while initial scripts
  have proper nonces. Parser-inserted same-origin scripts and event handlers
  cannot inherit strict-dynamic trust. Image-suffixed document paths remain
  protected and forged locale does not replace actual hydrated English.
- **10/10** security browser cases pass across desktop Chromium and Pixel 7
  emulation (15.8s). No production policy relaxation or runtime change required.
- Initial new-test failures assumed a literal `<html lang>` in Next's streamed
  404 error shell and required nonces on all later dynamically trusted scripts.
  Corrected assertions distinguish parser-emitted scripts from strict-dynamic
  loads and verify the actual hydrated document. Security assertions retained.
- **Residual low/platform limitation:** the raw Next 404 error shell initially
  lacks the root language attribute until hydration; the restored document has
  the correct language. No no-JavaScript 404 accessibility certification.
- External HTTPS/proxy/CDN/cache/load and assistive-technology assessment remain
  open. This is an independent source-review pass within this task, not external
  security certification or production approval.

Logs: `/tmp/gram-r6-continuation/csp-browser-final.log`.

## Milestone 2: identity safety review and corrections

- **Medium availability:** independently authenticated sessions for one account
  each held a session row before competing for the account; rotation later
  deleted all sessions, creating a real PostgreSQL lock cycle. Baseline
  `6a96a3f` handler overlay reproduces HTTP 200/500. Account-first NO KEY UPDATE
  ordering produces one success and one 401/403 denial, without deadlock.
- **Medium revocation integrity:** MFA verification could insert a session after
  logout-all had deleted prior sessions but before it deleted the locked
  challenge. Native baseline reproduces one surviving session after logout-all.
  Shared account locking for challenge creation, enrollment, verification,
  login, rotation and logout-all yields zero survivors. This was a revocation
  race, not a password-only privilege escalation.
- **Medium operational readiness:** pure supplied-array retirement checks did
  not establish DB coverage. New read-only owner diagnostics require complete
  visibility and a consistent snapshot; limited roles, pending/disabled old-key
  factors, active challenges, missing owners and incomplete counts fail closed.
- **Low predicate defect:** a current-key fingerprint prefix with a malformed
  digest was previously counted as migrated. Require the complete v2 digest
  format rather than a prefix alone.
- PGlite tests cover scoped diagnostics/keys/role/privacy behavior. New actual
  PostgreSQL tests prove both before/after races, missing schema permissions,
  RLS filtering, disabled pending factors and snapshot consistency. They mount
  only source/runtime read-only and use new network-disabled tmpfs containers.
- Test-harness corrections: lock waiters may queue on tuple locks rather than
  appear as direct blockers of the gate PID; observe both scoped SQL lock
  waiters. Use a valid 64-hex synthetic MFA challenge; explicitly grant schema
  USAGE only to the synthetic RLS probe after separately checking denial.
- Owner total-factor-loss and provider/vault/retirement operations remain blocked
  by the concrete approval packet in `R6B_OWNER_RECOVERY_SAFETY.md`.
