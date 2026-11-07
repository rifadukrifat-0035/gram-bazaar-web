# R6 finalization and owner-preview audit — in progress

Date: 2026-11-07 (Asia/Dhaka). Repository
`rifadukrifat-0035/gram-bazaar-web`, branch `feat/r6-reconciliation-20261107`.
Actual fetched remote starting HEAD is
`47ec023c8df287f24fde3d4ae803574ef36b281c`; the worktree was clean. Git refs
confirm main `b3f8a811`, PR #12/source `fac87a96` and original local `0307bbe`
preserved. Fetch used the existing approved Git path, without adding remotes.
Absent origin feature tracking refs in this isolated checkout were not repaired.

This is a sequence of distinct internal audit passes by the implementation
agent, not an independent human/third-party certification. Direct source,
before/after adversarial failures and actual execution outrank historical docs.

## Rotation 1 — verified defects and fixes

| Finding | Severity / boundary | Actual correction and evidence |
| --- | --- | --- |
| Production-server phase skipped startup checks when NODE_ENV was development/test/unknown | High deployment-configuration risk; not a remotely writable setting | New phase test failed before fix. Production-server validation now requires production NODE_ENV and refuses owner-preview mode. Dev/build phases remain separate; actual built controls being rerun |
| Imported nested address objects returned through auth/me, account and private export | Medium privacy | New synthetic canary failed before fix. String-only legacy address projection now covers all three boundaries; stored imported data is unchanged; bilingual strings preserved |
| Known checksummed migration rows could form a non-prefix journal | Medium maintenance integrity | New gap test failed before fix. Status/initialize now reject gaps before DDL or automatic repair; existing migrations unchanged; native rehearsal passes |
| Managed-preview launcher injected ALLOW_LOCAL_DB into production start and failed current security guards | Medium preview reliability / configuration | Replaced with explicit development-only loopback owner review, generated private demo accounts, clean credential allowlist, private env-file refusal and owned disposable database; no production bypass |
| Next dev rewrote a tracked generated type file during preview | Low worktree integrity | Reverted only the observed generated diff; preview now runs a runtime-source snapshot inside its owned temp directory, with a separate database subdirectory |

Actual evidence: focused privacy/migration/preview/startup **11 passes**;
complete Unit/API **181 passes** before one additional arbitrary-directory
refusal fixture; that extra fixture is checked separately before commit.
TypeScript/lint/build pass. Native CLI/migrations/concurrency/checksum/rollback,
authenticated archive tamper refusal and actual pg_dump/pg_restore pass.
Actual local Chromium verifies Bengali rendering, generated mode-0600 access
credentials and authenticated demo-owner access. Initial screenshot:
`/tmp/gram-r6-finalization-20261107/owner-home-bn-initial.png`.

Separate diff review checks: address projection changes read boundaries only;
schema/financial/order logic untouched; all existing SQL files retained; preview
cannot inherit database/MFA/provider/task credentials or bind publicly; source
snapshots and credentials stay outside public assets; production phase cannot
select the preview profile. Additional full acceptance and teardown checks are
pending Rotation 2 and must not be inferred from this section.

## Dependency review

Fresh npm audit exits 1: **eight moderate development-tool findings**, zero
high/critical. Current upstream typescript-estree 8.72.1 still depends on
minimatch ^10.2.2. Latest React 7.37.5, JSX-a11y 6.10.2 and import 2.32.0 plugins
still declare ESLint peers only through 9; the ESLint 9 support warning therefore
cannot safely be silenced with a blind 10 upgrade. Audit recommends a major
Next-config downgrade to 15.5.29, which is not an approved compatible fix. No
overrides, audit suppression, disabled rules or peer-check bypass were used.
Final production-only audit is pending the final lockfile.

## Rotation 2 and third pass

Pending: independent re-review of Rotation 1, full commerce/media/privacy,
desktop/mobile/axe/keyboard/SEO/performance, clean installation, native RLS and
concurrency, safe-preview lifecycle and exact-source acceptance. Final source
identity, counts and disposition will be added after actual completion.

## Current external gates

Current environment is running with enforced restricted policy revision 1;
api.github.com is absent. Saved settings draft already contains only that
additional custom host; it is not applied to this executor. No GitHub connector
or desktop-control/open-viewer tool is callable. Native Git verifies PR #12's
head, but live PR open/draft state and exact-head Actions conclusions remain
unverified. No alternate-host or credential-routing bypass is attempted.

No approved hosting identity, protected project or commercially eligible free
plan is verified. Local loopback rendering is real but is not an external
preview URL. See `R6_OWNER_PREVIEW_GUIDE.md` and `R6_REMAINING_OWNER_ACTIONS.md`.

Current classification: **R6 implementation incomplete**. In particular,
approved owner total-factor-loss/factor replacement protocol is undecided and
its operational recovery interface is intentionally not invented. Other real
key/provider/legal/manual-accessibility/governance/release gates remain open.
No production data, real recovery, key retirement, provider activation, main
write, merge, destructive live operation or hosted deployment occurred.
