# Step 3.2D.12 — picomatch supply-chain investigation (source-only)

Baseline: `87d9d8845a38d8fd93afb2960410ec71c1577e7d`.
Branch: `feat/step-3-2d12-dependency-security-recovery-20261118`.
Date: 2026-11-18.

## Decision

**BLOCKED / NOT REMEDIATED.** Do not bypass `scripts/review-r7h-dependency-audit.mjs`, weaken severities, allowlist this High finding or label quality as passed. This step contains a lockfile-based graph review and documentation, not an installed-package execution, audit re-run, patched release, production test, or third-party security certification. No package, lockfile, workflow gate, application code, live database or backup executor was modified.

Official reviewed advisory: https://github.com/advisories/GHSA-fc5q-39xc-vjpf (CVE-2026-112366). At this review, affected range through picomatch 4.0.7, no official patched npm release listed. Reconfirm primary advisory and registry on next action.

## Evidence directly from baseline package-lock.json

| Resolved path | Version | Lockfile dev=true | Immediate importing package | Locked upstream path |
| --- | --- | --- | --- | --- |
| `node_modules/picomatch` | `2.3.2` | yes | `micromatch@4.0.8` requiring `^2.3.1` | `fast-glob@3.3.1` → `micromatch` |
| `node_modules/tinyglobby/node_modules/picomatch` | `4.0.7` | yes | `tinyglobby@0.2.17` requiring `^4.0.4` | `@typescript-eslint/typescript-estree@8.72.1` and `eslint-import-resolver-typescript@3.10.1` → `tinyglobby` |
| `node_modules/tinyglobby/node_modules/picomatch` | `4.0.7` | yes | `fdir@6.5.0` requiring `^3 || ^4` | `tinyglobby@0.2.17` → `fdir` |

All listed picomatch entries were marked `dev: true` by the lockfile. The root devDependencies include `eslint@^9.39.5` and `eslint-config-next@^16.4.3`; the exact full ancestor path for `fast-glob` was **not exhaustively reconstructed** in this metadata-only pass. Lack of production lock entries is not a runtime exploitability proof. No evidence was collected that attacker-controlled extglob patterns reach these tools, but that exposure remains **unverified**.

The existing CI quality job runs `npm audit --omit=dev` and then `node scripts/review-r7h-dependency-audit.mjs`. The review script fails on any High or Critical report and confines an inherited Moderate minimatch exception to known dev-only packages. The GitHub run `44180437087` on the baseline concluded disposable-postgres SUCCESS and quality FAILURE. Keep that exact behavior.

## Remediation decision

1. **Preferred:** official fixed picomatch release, with independently verified advisory and npm registry metadata, compatible parent ranges, minimal lockfile update, fresh `npm ci`, production and full audit, focused functionality and full CI.
2. **Alternative:** supported parent-tool replacement or upgrade reducing/removing every vulnerable node; test ESLint, TypeScript, glob behavior, build and browsers.
3. **When no supported fix exists:** retain this blocker, constrain glob input at invocation boundaries when shown necessary, avoid running repository-untrusted code in privileged CI contexts, and review future advisory updates; do not apply `npm audit fix --force`, install unreviewed forks, or use affected-version overrides.
4. Any vendor patch would need exact upstream provenance, license, diff audit, maintainability and independently reproduced non-hanging regression tests before consideration.

## Remaining verification

- Confirm advisory current timestamp / patched range on primary source and registry.
- Run actual `npm ls picomatch --all`, `npm explain picomatch`, `npm audit --json`, `npm audit --omit=dev --json` in a controlled checkout.
- Verify full dev-tool dependency provenance and whether untrusted glob patterns reach picomatch; no risky ReDoS payload in live CI.
- If a safe fix becomes available, implement minimal change and rerun full pipeline. No green-CI assertion from this documentation-only change.

## Safety

Only remote GitHub source reads, public advisory research and new source documentation on a feature branch. No Supabase reads/writes, backup, restore, OAuth/Drive/Bitwarden access, secrets, paid cloud resource, production/staging deploy, or main merge. No tests were executed for these documentation-only changes; GitHub CI conclusions for the new branch require future observation.
