# R6 finalization and owner-preview audit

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
| Production-server phase skipped startup checks when NODE_ENV was development/test/unknown | High deployment-configuration risk; not a remotely writable setting | New phase test failed before fix. Production-server validation now requires production NODE_ENV and refuses owner-preview mode. Dev/build phases remain separate; built controls subsequently passed in final acceptance |
| Imported nested address objects returned through auth/me, account and private export | Medium privacy | New synthetic canary failed before fix. String-only legacy address projection now covers all three boundaries; stored imported data is unchanged; bilingual strings preserved |
| Known checksummed migration rows could form a non-prefix journal | Medium maintenance integrity | New gap test failed before fix. Status/initialize now reject gaps before DDL or automatic repair; existing migrations unchanged; native rehearsal passes |
| Managed-preview launcher injected ALLOW_LOCAL_DB into production start and failed current security guards | Medium preview reliability / configuration | Replaced with explicit development-only loopback owner review, generated private demo accounts, clean credential allowlist, private env-file refusal and owned disposable database; no production bypass |
| Next dev rewrote a tracked generated type file during preview | Low worktree integrity | Reverted only the observed generated diff; preview now runs a runtime-source snapshot inside its owned temp directory, with a separate database subdirectory |

Actual evidence: focused privacy/migration/preview/startup **11 passes**;
complete Unit/API **181 passes** before one additional arbitrary-directory
refusal fixture; that extra fixture passed separately before commit and is included in the final 191.
TypeScript/lint/build pass. Native CLI/migrations/concurrency/checksum/rollback,
authenticated archive tamper refusal and actual pg_dump/pg_restore pass.
Actual local Chromium verifies Bengali rendering, generated mode-0600 access
credentials and authenticated demo-owner access. Initial screenshot:
`/tmp/gram-r6-finalization-20261107/owner-home-bn-initial.png`.

Separate diff review checks: address projection changes read boundaries only;
schema/financial/order logic untouched; all existing SQL files retained; preview
cannot inherit database/MFA/provider/task credentials or bind publicly; source
snapshots and credentials stay outside public assets; production phase cannot
select the preview profile. These are historical Rotation 1 counts; fresh final acceptance and teardown
checks are recorded under Rotation 2 below.

## Dependency review

Fresh npm audit exits 1: **eight moderate development-tool findings**, zero
high/critical. Current upstream typescript-estree 8.72.1 still depends on
minimatch ^10.2.2. Latest React 7.37.5, JSX-a11y 6.10.2 and import 2.32.0 plugins
still declare ESLint peers only through 9; the ESLint 9 support warning therefore
cannot safely be silenced with a blind 10 upgrade. Audit recommends a major
Next-config downgrade to 15.5.29, which is not an approved compatible fix. No
overrides, audit suppression, disabled rules or peer-check bypass were used.
Final production-only audit on the committed lockfile reports zero findings.

## Rotation 2 — independent source and full-system review

Rotation 1 exact committed/pushed checkpoint:
`7d3d95a573a96ad99df8f447747dc693dc383701`. A separate pass reviewed its full
diff, preview ownership/cleanup, import cycles, privacy read boundaries and
phase behavior, followed by fresh commerce and adversarial tests.

| Finding | Severity | Correction / closure evidence |
| --- | --- | --- |
| Valid magic headers accepted forged/truncated uploads; real photo metadata survived; highly compressed oversized pixel surfaces were accepted | Medium privacy/resource integrity | Before-fix cases reproduced. New owner/admin uploads require actual decoding, strip EXIF/ICC/XMP/IPTC, auto-orient, normalize within 2400px, reject recognized animation, retain 2 MB input/output limits and add a 16 MP ceiling. Two native jobs/process and 5-second processing timeout; safe 400/429/503 errors. Seven adversarial cases pass, including exact pixel boundary, legacy preservation and decoded-pixel/HTTP/storage integrity |
| Admin identity lookup rejection left an indefinite, unannounced loading state | Medium availability/accessibility | Before-fix browser failed. Announced loading, alert and bilingual retry now recover to actual login; cancellation guards stale lookups. Desktop/mobile full tests include the regression; no protected API access is granted |
| API/direct DB workers depended on Next CLI startup hook; unsafe TLS/missing keys or a warmed pool could escape strict validation | High configuration parity | Two before-fix cases failed. Shared full validator now runs at production API entry and before cached DB access. Twelve focused startup/reconciliation/parity cases and final full acceptance pass; valid liveness/warmed-pool controls retained. This is local entry-boundary evidence, not a hosted serverless certification |
| Full-page screenshots left below-fold lazy images unloaded | Low evidence quality | Capture now scrolls actual visible images and requires successful decode before recording; no application source workaround |

Sharp 0.35.5 was already locked/installed through Next; it is now an explicit
pinned production dependency. No other package version changed. New uploaded
byte content is intentionally reencoded; the media table, API HTTP 200/{url}
contract and existing media/product references remain unchanged. Existing
fixtures now assert decoded pixels plus exact normalized DB/HTTP bytes and
actual library sizes, rather than assuming the upload's encoded bytes survive.
No authorization/status assertions were removed. Existing historical uploads
are not sanitized in place; review their provenance before public release.

Workflow source now retains all prior gates and adds private owner-preview
lifecycle verification and a production-only advisory audit. Full development
audit remains visible and unresolved, not suppressed by this separate gate.

## Final-source acceptance

- Clean locked `npm ci`: PASS (378 packages); ESLint peer-support warning retained.
- Complete Unit/API: **191 PASS / 0 FAIL / 0 SKIP**.
- Full browser: **130 PASS / 0 FAIL / 6 established SKIP** (desktop 65/3; mobile 65/3).
- Dedicated privileged MFA / owner / accessibility browser: **1 PASS / 0 FAIL / 0 SKIP** (7.4 seconds).
- Retained focused origin/commerce CI subset: **16 PASS / 0 FAIL / 0 SKIP** (46.5 seconds).
- Additional focused security/admin desktop/mobile: **12 PASS / 0 FAIL / 0 SKIP** (17.3 seconds).
- Private owner preview integration: **1 PASS / 0 FAIL / 0 SKIP**, real BN/EN,
  guest COD, customer/owner login, retry/permissions, noindex/no-store, no external
  browser requests, 0600 credentials and complete owned-directory cleanup.
- Four preview refusal unit fixtures are included in the 191, not extra counts.
- TypeScript, ESLint, build, built-server refusal and positive controls: PASS.
- Native PostgreSQL 17.11: identity races/revocation/RLS visibility PASS;
  maintenance CLI/adoption refusal/journal gaps/checksums/concurrency/rollback
  PASS; authenticated archive tamper denial and actual pg_dump/pg_restore PASS;
  retained real pg.Pool commerce/no-oversell/cart/shipment/outbox tests PASS.
- Known vulnerability floors and tracked-file high-confidence secret signatures:
  PASS; these are scoped scans, not a guarantee of all secret/history detection.
  Default sandbox scanner subprocess failed once; approved execution passed.
- Production audit: **0 findings**; full audit: **8 moderate / 0 high / 0 critical**
  (expected nonzero exit). Unsupported ESLint 9 peer support remains open.
- `git diff --check` and staged-diff check: PASS.

Browser fixtures are fresh marker-owned disposable PGlite per project; native
fixtures are owned, network-disabled temporary PostgreSQL containers. Six
retained viewport skips partition three widths to each matching project; all
six widths execute in the appropriate opposite project. No new skip, axe rule
exclusion or assertion suppression was added.

Final measured public initial script bytes: **263542** desktop and mobile,
seven local fonts, zero external font requests; observed CLS desktop
0.0010319250292248196 / mobile 0. This retains the earlier measured reduction;
it is not a Lighthouse score, field CWV, capacity/load or device certification.
Fourteen owner captures have zero reported automated WCAG A/AA violations;
axe incomplete color-contrast/aria review remains in their manifest, with human
assistive-technology, physical devices and broader engines still unverified.

Runtime source fingerprint shared by root and preview snapshot:
`6bdf1447696fb6208b62b1d397d5557b21068fff55aac305a80e03d68a9f90ae`.
Local logs and screenshot evidence are preserved outside Git under
`/tmp/gram-r6-finalization-20261107/`; the downloadable owner pack contains only
real screenshots, the sanitized evidence manifest and a review guide.

## Third pass — final accumulated R6 audit

Exact Rotation 2 implementation checkpoint, normally pushed and confirmed:
`8a53956b6b1c6d30061ae4edf7f124c750bc5c4c`.
A distinct post-commit third pass reviewed the accumulated inventory (126 files
against preserved main, including historical docs/tests) and the 42-file
mission diff, then rechecked sensitive source hunks and closure evidence.
No additional runtime change was required. The final follow-up changes reports
only; all runtime/test/lock/workflow content remains identical to this tested
checkpoint. The final task response and external resume manifest pin the last
documentation HEAD without a self-referential commit-hash claim.

Reviewed accumulated source inventory against preserved main `b3f8a811` and
mission diff against `47ec023`: auth/MFA/session and account-lock ordering,
complete-visibility key retirement, private projections/export/retention,
request size/origin/error/cache/nonces, pricing/stock/cart/outbox transaction
boundaries, additive earlier MFA/privacy SQL, migration journal/maintenance,
backup authentication, startup/API/DB parity, image decoder admission, preview
credential isolation/cleanup, dependency lock and read-only CI permissions.
This mission changes no migration, order/inventory/payment implementation,
`hosting-preview/` or `design-studies/`. Existing R6 schema is preserved.

Both new High configuration findings have before/after closure evidence; no
new unresolved Critical/High code defect was identified in this scoped final
review. High release-assurance gates for real identity/provider/staging remain
OPEN, as distinct from the fixed code defects.
This is an internal source/test audit, not proof of absence of vulnerabilities.
Eight moderate development advisories, unsupported lint peers, legacy media
metadata, manual accessibility and the external gates below remain recorded.


## Current external gates and release classification

Current environment is running with enforced restricted policy revision 1;
api.github.com is absent. Saved settings draft already contains only that
additional custom host; it is not applied to this executor. No GitHub connector
or desktop-control/open-viewer tool is callable. Native Git verifies PR #12's
head, but live PR open/draft state and exact-head Actions conclusions remain
unverified. No alternate-host or credential-routing bypass is attempted.

The owner confirmed neither a Desktop viewer nor a connected protected preview
provider is available. No approved hosting identity, protected project or
commercially eligible free plan is verified. Local loopback rendering is real but is not an external
preview URL. See `R6_OWNER_PREVIEW_GUIDE.md` and `R6_REMAINING_OWNER_ACTIONS.md`.

Current classification: **R6 implementation incomplete**. In particular,
approved owner total-factor-loss/factor replacement protocol is undecided and
its operational recovery interface is intentionally not invented. Other real
key/provider/legal/manual-accessibility/governance/release gates remain open.
No production data, real recovery, key retirement, provider activation, main
write, merge, destructive live operation or hosted deployment occurred.

Historical owner-verified CI only: source
`e8fdbbb04c630ddfd3077d4aee81b2443e9629c0`,
[run 42328922840](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42328922840),
both jobs successful. No later source's Actions result has been independently
read through the blocked API. Normal push may trigger CI but never proves it.

## Final checkpoint and preservation

- R1: [7d3d95a](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/7d3d95a573a96ad99df8f447747dc693dc383701).
- R2 tested implementation: [8a53956](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/8a53956b6b1c6d30061ae4edf7f124c750bc5c4c).
- Only reconciliation feature-branch pushes were performed, without force.
  Original local R6, main and PR12 Git heads match their initial identities;
  no PR metadata or release settings changed. Live draft/open state is unverified.
- Source controls and test snapshots match the preview fingerprint. Reports-only
  follow-up does not claim fresh CI; exact final source still needs approved
  Actions reads, both full job conclusions and matching head SHA.
- Reproducible complete binary patch from mission base 47ec023, Git preservation
  bundle, final SHA/checksum resume manifest and static screenshot review ZIP
  are retained as task artifacts outside the source worktree. No credential or
  database is included in the screenshot pack.
