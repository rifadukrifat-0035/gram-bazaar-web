# R7A — Baseline, CI and page-loading stability

Date: 2026-11-07, Asia/Dhaka. This report covers **R7A only** under the owner's
Master Autonomous Development Protocol. R7B–R7H are not authorized by this
execution. Internal review passes are separate passes by the implementation
agent, not third-party certification or production approval.

## A. Identity and bounded scope

- Repository: `rifadukrifat-0035/gram-bazaar-web`.
- Authorized branch: `feat/r6-reconciliation-20261107`.
- Starting local/fetched remote SHA: `45ccd43dde271e0591106f1a279eed3b9d2c2452`.
- Final tested implementation checkpoint: `a72b3c6f18547fac241d0b5d0d9e5e7591d4183e`. Runtime source SHA-256: `c9a8ff33363faa792b0036b90d6b0f70b1d634da820fb4b1dab7d8f665b76fd5`.
- Final reports-only checkpoint: the task response/checkpoint artifact identifies
  exact HEAD; the commit containing this report cannot contain its own SHA.
- Scope: verify current R6 ancestry, actual CI and Node/V8 evidence; assess
  route/catalogue/cart/checkout/account/admin/API/readiness/preview behavior;
  reproduce concrete failures, minimally fix them and verify the exact source.

Bounded checklist: preserve refs/worktrees; read actual CI; test catalogue
outages and recovery; retain cart/auth isolation and bilingual accessibility;
run existing gates; independently review the diff; commit/push only this branch;
verify exact-head Actions and stop for owner review. No new framework/provider,
product, language-default, approval/dispatch/tracking workflow or visual redesign.
Mustard-oil units, merchandising, English default and regional branding remain
in the later owner-gated R7 milestones, not missing R7A implementation work.

## B. Initial findings

The clean task checkout contained the completed R1–R6 root Next.js 16/React 19/
TypeScript modular application. Deployed runtime uses strict PostgreSQL/MFA/TLS/
origin validation; tests and owner review use explicit owned disposable PGlite.
Existing catalogue/search/media/CMS/galleries, shopping/COD, customer/privileged
identity, stock/delivery/reporting/privacy, CSP/SEO/readiness and review tooling
were retained. Installed direct dependencies match the unchanged lockfile.
The historical `hosting-preview/` Vinext/Cloudflare implementation is separate.

Owner-supplied Codespace state remains historical/uninspected remotely:
`/workspaces/gram-bazaar-web`, `feat/r6a-d-autonomous`, `0e54cf1...`, many unknown
untracked files. Its old preview launcher is not the current isolated launcher.
No branch switch, cleanup, install or execution was performed there. No tracked
Codespaces configuration exists at either supplied revision. Port privacy,
ignored env files, inherited secrets and owner forwarding access remain unknown.

Concrete source gap: catalogue failure hid public route content without an
announced error/retry. A real SSR catalogue failure also stayed visible after a
successful client fetch because the old error was never cleared. This affected
page availability, not server pricing, stock, authorization or data integrity.
Six before-fix desktop cases failed, including both languages and real production
SSR failure controls against an unreachable synthetic loopback DB.

## C. Rotations and corrections

| Rotation | Actions / findings / disposition |
| --- | --- |
| 0 — verification | Verified identity, clean status, fetched actual target/main/original remote state, inspected R6 code/docs/preview/CI and dependency boundaries. Native Git refs and read-only API confirmed preserved heads and open draft PR12. No old checkout restored/reset |
| 1 — implementation | Reproduced six catalogue cases. `Storefront.tsx` now has independent cancellable catalogue refresh, clears only catalogue error on success, preserves identity/cart, provides bilingual heading/alert/retry, pending status/disabled retry and named loading state. API/DB/security/business contracts unchanged |
| 2 — adversarial verification | Repeated 503 and held retry, keyboard retry, network abort, real SSR failure then healthy client catalogue, guest bag preservation, no order write, no extra identity lookup, anonymous admin refusal and unexcluded axe checks. Twelve focused cases pass. An initial test incorrectly expected an English error in Bengali; corrected to the existing Bengali safety text, retaining the assertion |
| 3 — integration | Complete existing gates run below. Review caught that older suite adds synthetic products: new test now compares count and full names against the actual fixture catalogue. One owned desktop run was deliberately interrupted before completion to strengthen that assertion; it is not counted as acceptance. New error/pending/recovery screenshots captured from real app views |
| 4 — independent source review | Distinct post-regression pass re-read the complete implementation/test/workflow diff and report changes; confirmed no business/role/schema mutation, no new in-scope Critical/High code defect, bounded test process ownership and no secret/environment logging. Stronger fixture-sensitive assertions retained |
| 5 — acceptance / delivery | Local acceptance, separate review, normal implementation commit/push and exact-source CI confirmed. Run42378807691 succeeded in both jobs at a72b3c6. This reports-only follow-up retains identical runtime/tests/workflow; final documentation HEAD is separately checked in the task checkpoint |

Changed implementation files:

- `components/Storefront.tsx`: catalogue state/effect and accessible recovery.
- `tests/e2e/r7a-loading-recovery.spec.ts`: six scenarios per desktop/mobile project,
  including actual built-server outage controls and screenshot attachments.
- `.github/workflows/r6-verification.yml`: safe Node/V8/platform/kernel/parallelism/
  heap diagnostics only, without environment values. All existing gates retained.
- Reports/ledgers: this file, `R7_PROGRESS.md` and explicit current-state pointers
  in relevant R6 reports. No schema/migration/package/lock/provider changes.

## D. CI and Node/V8 evidence

Independently read through the now-approved `api.github.com`:

- [Run 42358864233 attempt 1](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42358864233/attempts/1),
  SHA `45ccd43...`: quality **failure** at Unit/API; disposable-postgres **success**.
  Later quality steps were skipped. The reported Node 24.22.2 `jit_page.has_value()`
  native failure is retained as reported, not reclassified as a business assertion.
- An explicit controlled full rerun of the **unchanged** source was authorized as
  diagnosis, not a silent retry/fix. [Attempt 2](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42358864233/attempts/2)
  completed with **quality success and disposable-postgres success**, including
  all quality-step conclusions. This does not establish the crash's root cause.
- Raw log retrieval redirects to `results-receiver.actions.githubusercontent.com`,
  denied by the runtime policy. An exact-host proposal was saved alongside the
  existing API host; no wildcard, credential change, application bypass, apply or
  environment publication occurred. Signed log URLs are not copied into reports.
  Job metadata/conclusions are independently verified; raw CI test counts are not
  inferred from local results. Historical complete native stack remains unavailable.
- Prior read-only investigation on the same base: inventory 7/7 on Node 24.22.1
  and 24.22.2; whole suite 191/191 twice plus a 2 CPU / 7 GiB offline container control
  on 24.22.2. These are historical controls, not final acceptance of new source.
- Fresh R7A final gates use checksum-verified temporary Node 24.22.2/V8
  13.6.233.17-node.63. Installed host Node 24.22.1 is unchanged. No runtime/JIT/
  concurrency/security flag, test retry or speculative downgrade was introduced.

The upstream JIT registry check exists identically in the two reviewed patch
versions. Native/JIT/Wasm interaction is a hypothesis; no proven application or
specific runtime root cause was found. No native-crash fix is claimed.

### Final local results

| Gate | PASS | FAIL | SKIP |
| --- | ---: | ---: | ---: |
| Complete Unit/API | 191 | 0 | 0 |
| Full desktop | 71 | 0 | 3 |
| Full mobile | 71 | 0 | 3 |
| Dedicated MFA/owner/axe | 1 | 0 | 0 |
| Retained focused CI subset | 16 | 0 | 0 |
| New R7A focused recovery, also included in full suite | 12 | 0 | 0 |
| Isolated owner-preview lifecycle/commerce | 1 | 0 | 0 |

Six browser skips are the unchanged width/project partition: three widths skip
in each project and execute in the other. No new skip or rule exclusion. Focused
counts overlap full coverage and are not added as unique tests.

TypeScript, lint, build, built startup refusal/positive controls, scoped offline
secret/version gates and diff checks PASS. Real owned PostgreSQL 17.11 identity/
RLS/revocation, migration/CLI/gap/checksum/concurrency/rollback, authenticated
archive tamper denial and actual pg_dump/pg_restore PASS; retained pg.Pool
commerce/stock/cart/shipment/outbox concurrency PASS. Production audit zero;
full audit eight moderate, zero high/critical (expected audit exit 1).

Final measured initial public JavaScript is 263710 bytes in desktop and mobile,
+168 bytes from the retained 263542 baseline; seven local fonts/zero external
font requests. Observed CLS desktop 0.0010319250292248196 / mobile 0 unchanged.
This is a local resource measurement, not Lighthouse/field CWV/load certification.

All mutated databases are owned disposable PGlite or network-disabled temporary
PostgreSQL 17.11. The SSR test uses a synthetic production-shaped configuration
with an unreachable loopback DSN and current guards; it never initializes or
connects to persistent production data. The recovery browser GET receives the
actual isolated fixture catalogue, not fabricated UI or business records.

Commands executed (common local prefix for final gates:
`PATH=/tmp/gram-r6-ci-recovery-20261107/node-v24.22.2-linux-x64/bin:$PATH`):

```text
npm test
npm run typecheck
npm run lint
NEXT_TELEMETRY_DISABLED=1 npm run build
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- tests/e2e/r7a-loading-recovery.spec.ts
CHROMIUM_PATH=/usr/bin/chromium R4_CAPTURE_STAGE=r7a npm run test:e2e -- --project=desktop
CHROMIUM_PATH=/usr/bin/chromium R4_CAPTURE_STAGE=r7a npm run test:e2e -- --project=mobile
CHROMIUM_PATH=/usr/bin/chromium R6_MFA_BROWSER_TEST=true npm run test:e2e -- --config=playwright.r6-mfa.config.ts --project=desktop
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- tests/e2e/r6-origin-regression.spec.ts tests/e2e/storefront.spec.ts --project=desktop
CHROMIUM_PATH=/usr/bin/chromium npm run verify:owner-preview
node scripts/verify-r6-startup.mjs
node scripts/verify-r6-identity-postgres.mjs
node scripts/verify-r6-postgres.mjs
node scripts/verify-r5-review-postgres.mjs
node --import tsx scripts/scan-committed-secrets.ts
node --import tsx scripts/verify-r6-security-versions.ts
npm audit --omit=dev --json
npm audit --json
git diff --check
git diff --cached --check
```

`NEXT_TELEMETRY_DISABLED=1` was also set for browser runs. Individual actual
logs/metadata are preserved in the downloadable R7A evidence artifact.

Final exact-source CI: [run42378807691](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42378807691), exact implementation SHA
`a72b3c6f18547fac241d0b5d0d9e5e7591d4183e`: **quality SUCCESS and
disposable-postgres SUCCESS**, both completed and independently read via the
approved API. All quality-step conclusions, including full desktop/mobile,
are success. Raw CI counts are not invented from the local counts above.
The final reports-only HEAD is also checked before the task ends; its exact SHA
and run link are pinned in the final task response/downloadable checkpoint.

## E. Separate source-review findings and limits

| Review boundary | Evidence and disposition |
| --- | --- |
| Security/authorization | No API/auth/role/cookie/CSP/TLS/RLS change; anonymous admin remains403 in new cases; existing security/MFA gates pass |
| Business and data integrity | Catalogue retry issues read-only GET; no checkout write, bag loss, identity refresh or migration/stock/price change. Native and full commerce regressions pass |
| Failure recovery | Real SSR outage, repeat503, network abort, held request/keyboard retry pass in BN/EN desktop/mobile; error clears only on successful catalogue retrieval |
| Accessibility | Announced named error/loading/pending states and keyboard retry; unexcluded WCAG A/AA scans report no violations for tested error views. Manual AT/device and incomplete axe rules are not certified |
| Performance | +168 initial script bytes, no new dependency/fonts, retained measured CLS. No unmeasured capacity claim |
| Remaining evidence gap | Historical full native stack/log archive blocked at official redirect host; actual Codespace privacy/env/viewer inaccessible. No invented root cause/preview URL |

No further runtime correction was required by this separate review. Historical
native crash remains not reproduced/undetermined, not silently closed as fixed.

Existing API auth/ownership, stock/pricing/cart transaction fences, MFA, CSRF,
nonce/TLS/RLS and preview guards are unchanged. No new business assumption or
real record/provider event was introduced. Catalogue retries are read-only and
never submit checkout or log the customer out. Active-effect cleanup prevents
late responses after unmount; pending retry admission prevents duplicate clicks.

Eight moderate development-tool advisories and unsupported ESLint plugin peers
remain explicitly open; production-only audit results are separate. No blind
major upgrade/override, audit suppression or disabled test/axe rule was used.
Manual assistive technology, physical devices, genuine protected-host/proxy,
provider grants/restore, real identity/key recovery and legal/release gates stay
outside this bounded assessment. Internal review is not a penetration test.

## F. Source control and preservation

Implementation commit [a72b3c6](https://github.com/rifadukrifat-0035/gram-bazaar-web/commit/a72b3c6f18547fac241d0b5d0d9e5e7591d4183e)
was normally committed/pushed and confirmed. It includes only the listed nine
files (three implementation/test/workflow files and six reports/ledgers). This
post-CI follow-up changes reports only. Runtime, tests, lockfile and workflow
are byte-identical to the CI-verified implementation. No untracked source is
omitted; final clean status/remote HEAD and reports-only CI are checked and
supplied in the task response/checkpoint

Preserved main `b3f8a811152072fd23128a23940c7b33c83ac367`, PR12/source
`fac87a96beb226cb5e9b3186428ea340cdd54d89` (API confirmed open/draft), original
local R6 `0307bbef87c203d34eea8ce074fd28256d0cc926`. No force/reset/rebase/merge,
main/PR12 update, destructive live operation, provider activation or deployment.
Unknown remote Codespace files were not accessed, discarded or claimed backed up.

## G. Owner preview

The current root/snapshot runtime fingerprint is
`c9a8ff33363faa792b0036b90d6b0f70b1d634da820fb4b1dab7d8f665b76fd5`.
Fourteen actual current-source owner-preview views plus twelve actual BN/EN
desktop/mobile catalogue error/pending/recovery views are in the owner review
ZIP. Production regression screenshot bodies were exported from passing
Playwright JSON; separate recapture through the guarded private owner profile
keeps every downloadable view's contact data synthetic. Both sets are genuine
rendering, not generated artwork or retouching. A temporary capture helper
initially assumed production-style request timing in development and timed
out. It was made phase-aware for development request replay. The helper was fixed
and all twelve private views/cleanup passed; application code and the strict
production regression assertions were unchanged. Original evidence is retained.
The agent visually inspected actual admin and Bengali catalogue-state captures;
manifest/checksums and access limitations accompany the artifact.

No genuinely verified external preview URL exists. A normal read-only attempt
to inspect the supplied Codespace through the now-available GitHub API returned
`403 Resource not accessible by integration`; no permission change/retry,
workspace execution or port action followed. The Codex loopback address is
not an internet preview. Existing owner Codespace checkout/privacy/environment
remain unverified; the earlier conditional safe-worktree/private-forwarding guide
remains relevant, not proof of execution. Do not run the old checkout's launcher.
No production secrets, real accounts/data, generated demo access file or database
is included in screenshot packs. Synthetic credentials are private per run and
removed with the owned snapshot on stop. The original R6 14-screenshot pack stays
unchanged as historical R6 evidence, not a screenshot of new branding/redesign.

Owner checklist: review BN/EN error/retry and normal pages, keyboard/focus,
mobile wrapping, cart/COD, account/admin and any actual content corrections.
Design acceptance is separate from R7A engineering tests and public release.

## H. Final classification

**Implementation complete; external verification pending.**

All local R7A gates and the implementation's exact-SHA quality and PostgreSQL
jobs pass. The catalogue-loading gap is closed. The historical complete native
stack/root-cause investigation and actual owner Codespace/private-preview access
remain unverified because the official log host is blocked and Codespaces API
returns403 for this integration. A successful rerun is not a claimed native
fix. This classification preserves those real evidence/access limits; it does
not call local code untested or substitute production/provider approval.
The final reports-only HEAD's actual CI conclusion is supplied in the task
checkpoint; no later SHA is called green without reading both conclusions.
Owner independent acceptance, production release and R7B remain unapproved.

## I. Next milestone — STOP

R7B: mandatory admin order review/approval/hold/rejection and dispatch eligibility.
**Not started.** The owner must independently verify R7A and explicitly authorize
R7B. No self-authorization based on internal review or green CI.
