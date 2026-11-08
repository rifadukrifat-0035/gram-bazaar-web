# R7B — Mandatory order review and safe dispatch eligibility

Date: 2026-11-08 (Asia/Dhaka). Scope: **R7B only**, explicitly authorized by the
owner after R7A. This is an implementation-agent review, not third-party security
certification, owner design acceptance or production release approval.

## A. Identity

Repository: `rifadukrifat-0035/gram-bazaar-web`.
Branch: `feat/r6-reconciliation-20261107`.
Starting local/fetched remote: `b92f11f62c265bab4ba6f2b9170deb914dab5f50`.
The final commit containing this report cannot include its own hash. The final
SHA, push confirmation and independently read exact-SHA Actions run/job conclusions
are pinned in the delivered checkpoint/report and task response.

Scope: mandatory verification; daily/date-filtered pending queue; Approve/Hold/
Resume/Reject; product availability/preparation checks; RBAC/private audit;
reservation/concurrency/duplicate protection; approval separate from booking;
consistent BN/EN customer status. R7C and live provider activation are not started.

## B. Baseline and findings

The execution environment now runs shell commands and accesses the preserved
clean reconciliation worktree. Local and freshly read/fetched remote HEAD matched
b92f11f. Original local R6 branch/worktree, main and PR12 heads were inspected and
preserved. R7A source/report/ledger were read, not recreated or reverted.

Existing orders reserve stock at checkout and support awaiting → confirmed →
packing → ready → shipped, cancellation/release, quarantine-only returns, separate
COD and manual shipment snapshots. Missing: explicit verification records, private
review history, hold/resume semantics and a shared revision across review and
fulfillment actions. An awaiting parcel could previously accept a manually
recorded booking reference. Existing generic confirmation was not a checklist-
backed verification decision. These gaps motivated the bounded correction.

The initial pre-implementation test file failed; sandbox Node child-test IPC
collapsed reporting to a file-level result, so no before-fix per-case count is
claimed. A minimal two-case runner probe showed one file inside the sandbox and
two cases in supported escalated execution. All acceptance counts below use
working case-level reporting. No runner flags/retries or security controls were
changed to get green results.

## C. Rotations

| Rotation | Work, findings, corrections and disposition |
| --- | --- |
| 0 | Shell/repository/clean worktree, native remote heads/fetch, R7A docs, order/inventory/shipping/admin/API/db/tests/CI inspection. Existing architecture retained; R7B authorization acknowledged |
| 1 | Additive migration013, review/checklist/schema, locked approval/hold/resume/reject, revision conflicts, daily filter, admin review UI and public status projection. Checkout reservations and prices retained; no courier call added |
| 2 | API tests cover spoofed self-approval, explicit checks, RBAC/service role recheck, mixed actions, missing/stale revisions, hold/resume after packing, competing decisions, duplicate rejection/release, current availability/delivery constraints, customer privacy and Dhaka boundaries. Real pg.Pool adds approval/reject, hold/dispatch, duplicate-release and observed role-revocation races |
| 3 | Existing fixtures now explicitly approve/pack before recording booking evidence; original stock/snapshot/privacy assertions retained. Browser helpers perform real checklist actions and assert actual HTTP success. Full retained quality gates run; no tests/skips/axe rules removed |
| 4 | Separate accumulated-source review caught legacy in-flight outcome buttons being hidden and booking-reference saves missing the current availability recheck. Both corrected; legacy outcome/service tests added. A subsequent role-downgrade audit reproduced two permission failures, corrected stale role reuse and added the transactional role fence; complete validation repeated. Staff role is checked under transaction share lock; ordered product locks match checkout. Review history stays private. Formatting-only noise reduced with canonical-source equivalence checks |
| 5 | Final acceptance results, scoped diff/secret checks, normal commit/push and exact-HEAD CI are delivered in the checkpoint. Only this branch is written. Stop before R7C |

Intermediate errors retained: a precondition failure in the old shipment test
fixture, lint apostrophe escape, TypeScript helper-name collision/missing import,
and native snapshot fixtures not yet advanced to ready. Corrected fixtures keep
all original assertions; none of those failed runs is counted as acceptance.
The sandbox build also could not parse child TypeScript output; the same build
runs with supported subprocess IPC. The offline scanner similarly needed working child Git IPC; the same staged-file scan passed without changing signatures. No unsafe runtime/network workaround used.

## D. Validation

Acceptance is finalized in the delivered checkpoint; do not infer future CI
success from a local result. Local Unit/API: **206 pass, 0 fail, 0 skip**. This is
191 retained cases plus15 new (14 review/API cases and1 migration preservation).
Focused R7B browser: **4 pass, 0 fail, 0 skip**, across desktop/mobile, also included
in the full suite. Full browser: **desktop73 pass/0 fail/3 skip; mobile73 pass/0 fail/3 skip**.
All six skips are the unchanged viewport/project partition. Dedicated MFA browser
**1/0/0**, retained focused login/checkout/admin **16/0/0**, isolated owner-preview
lifecycle **1/0/0**. Focused cases overlap full coverage and are not counted as
extra unique browser tests. The fifteen new API/migration cases were also
retested after strengthening exact HTTP400 and duplicate-approval assertions;
**15/0/0**. No new skips or rule exclusions.

Actual commands (local Node24.22.2/V8 13.6.233.17-node.63 from the retained temporary
checksum-verified runtime; host installation unchanged). Common prefix:
`env PATH=/tmp/gram-r6-ci-recovery-20261107/node-v24.22.2-linux-x64/bin:$PATH`.
Browser commands also set `NEXT_TELEMETRY_DISABLED=1`:

```text
npm test
npm run typecheck
npm run lint
NEXT_TELEMETRY_DISABLED=1 npm run build
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- tests/e2e/r7b-order-review.spec.ts
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- --project=desktop
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- --project=mobile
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

All mutations use owned disposable PGlite or network-disabled temporary
PostgreSQL17.11. Native application concurrency, identity/MFA/RLS, migration
ledger/adoption/rollback and actual encrypted backup pg_dump/pg_restore gates are
retained. The review/commerce native gate is now also in GitHub Actions.
Production advisory audit0; full audit8 moderate,0 high/critical (expected audit
exit1). Existing development tooling advisories/unsupported peers remain open;
no speculative upgrades, suppressions or package/lock edits.

## E. Review findings and boundaries

A later review of the initially pushed commit found a concrete existing order
permission race: the handler discarded its second authentication result and reused
its earlier role for procurement-cost projection and COD permission. Controlled
real-SQL role downgrade tests both failed before the correction (cost15000 exposed;
COD HTTP200 instead of403). The order GET/POST now use the current guard result;
manual/payment mutations also share-lock and recheck the actor before locking the
order. Existing COD state/money rules are unchanged. Both cases pass after the
correction. Native pg.Pool additionally holds an uncommitted staff downgrade,
observes the mutation waiting on the role lock, then commits revocation: HTTP403,
payment unchanged. Complete local gates were repeated on the corrected source.
The initial commit `4600b8cfb0d9005cc24ecc23316d96b277a8b002` remains in history.
Its CI [run42436762740](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42436762740)
completed PostgreSQL SUCCESS but quality FAILURE at full desktop E2E; mobile was
skipped. API annotations identify only exit1, not a test case; raw-log host remains
blocked. This result is preserved and is not called a native crash or attributed
to the role correction without evidence. The follow-up uses Playwright's standard
line/GitHub reporters on both full browser commands so failures become ordinary
Checks API annotations. No tests, retries, runner limits or security policies
change. Owner was asked for the initial failure excerpt while independent work
continues. Final acceptance requires the corrected HEAD's complete success.
The final task checkpoint identifies its normal follow-up, not a rewritten commit.

The final separate source pass found no unresolved new in-scope Critical/High code defect. No new business pricing/stock quantity/verification policy is invented. Approve
records a staff attestation plus independent current inventory/delivery checks;
it does not guarantee provider acceptance. Ready and approved gate dispatch;
current checks repeat at the write boundary. Resume cannot restore old approval.
Hold keeps reservation; Reject atomically cancels/releases once. Failed delivery
retry never consumes the same warehouse stock twice. Concurrent actions serialize
on the order and compare revisions; rejected/stale actions do not append audit or
review history. Current role is rechecked before acquiring order/product locks.

Private review reasons/actors/checklists/revisions stay in staff-only detail and
audit APIs. Account/tracking expose only the verification state and their existing
explicit projections. Existing procurement restrictions, origin/MFA/CSP/TLS/RLS
and notification/provider fences remain. Public labels supplement truthful
fulfillment history in BN/EN; no courier timeline/ETA/GPS was invented.

Axe and keyboard verification apply to tested views, not every assistive
technology/device. Existing development advisory debt and historical V8 crash
root cause remain separate from this milestone. No internal review is represented
as independent external certification.

## F. Source control

Only the authorized reconciliation branch may receive the completed commit.
No force/reset/rebase/merge, main/PR12 update or production operation. Final clean
status, exact remote SHA and code patch/new-file coverage are checked and supplied
in the downloadable checkpoint. Source categories: review/domain/API/projection,
admin/customer UI, one additive migration, focused tests/native CI, existing test
fixtures updated for the stricter contract, and R7 documentation.

## G. Preview

Genuine current-source R7B browser screenshots are attached to passing desktop/
mobile tests; the existing isolated owner-preview launcher/guards are retained.
Twenty-two genuine current-source screenshots (14 guarded owner-profile views,
8 R7B review/customer-state views) and manifests accompany the downloadable pack.
Runtime fingerprint: `56fef051402b8d0254093d0b79167fc8f1779fadfa86016770e773eef99d8015`.
R7B captures show actual disposable synthetic records; customer screenshots crop
the result panel, excluding private-code input and unrelated contact footer.
The agent inspected actual mobile admin review and Bengali Hold screenshots. No external protected preview URL is claimed without actual access proof.
The previous owner Codespace state remains untouched and its access is not
invented. Screenshot review is not production publication or design approval.

## H. Classification and owner decisions

Local technical acceptance is complete. The final delivered checkpoint assigns
**Milestone fully verified** only if BOTH exact-HEAD GitHub Actions jobs complete
successfully; otherwise it must explicitly classify CI verification as incomplete.
This versioned pre-commit report never anticipates an unread CI result. Production
release remains separately unauthorized even when R7B technical gates pass.
Owner decisions still needed before operations: contact-verification procedure,
Hold/escalation SLA and any future expiry policy; handling external bookings when
an approved parcel is held/rejected; staging migration/backlog review and real
provider/governance acceptance. Current behavior preserves no automatic expiry
and no live courier activation. These decisions are not filled with invented
values or unsafe defaults.

## I. Next milestone — STOP

R7C: courier/dispatch integration boundary. **NOT STARTED.** Owner independent
review and explicit authorization are required before starting the next milestone.
