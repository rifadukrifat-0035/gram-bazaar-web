# R7C recovery, safety and acceptance report

## A. Source identity

Repository: `rifadukrifat-0035/gram-bazaar-web`.
Authorized branch: `feat/r7c-antigravity-20261108`.
Starting remote WIP: `0309a9c9cf08ee0534b977db3bd174ce63be6dc1`.
R7B base: `b057a1d265f2905a197e0c4b5b71536c563f71a0`.
Reviewed runtime implementation: `398c529f73be7154a7947e4160241a8dc3d6daad`.
Final delivery SHA, normal push confirmation, remote equality and matching CI
are pinned in the downloadable task checkpoint after its actual final commit.
The final source-control follow-up contains reports only; it does not rewrite
this implementation or anticipate an unread CI result.

Recovery worktree: `/workspace/gram-bazaar-r7c-recovery`. Existing Codespace
`/workspaces/gram-bazaar-r7c` is on another machine and was not executed here.
Historical dirty Codespace/worktree, original R6 branch, reconciliation branch,
main and Draft PR12 were preserved. No reset, rebase, merge, force push, remote
repair, GitHub/production permission change or environment publication was used.

## B. Actual WIP recovery

Fetched and independently matched the exact latest remote WIP before source
edits. Audited all13 WIP files: courier-adapter/dispatch/capabilities/shipments,
API handler/error mapping, admin editor/types, migration014 and its plan/test
fixtures plus the handoff. The handoff was stale: it described only initial
planning although the commit contained an implementation. Its asserted official
provider contract/invoice guarantees remain unverified; historical text is kept
with a prominent correction notice.

Unchanged WIP focused tests:12 pass/0 fail/0 skip. Typecheck/lint passed. The
interrupted undefined assertion did NOT reproduce, so no cause is invented.
Production build actually failed because client capabilities reexported server
DB/adapter modules, pulling pg/fs/net/tls into the browser. Corrected the import
boundary, retaining the existing client capability API and application structure.

Preserved useful WIP: booking schema/state vocabulary, adapter interfaces and
mock, service/API names, manual editor/fields and migration014. Corrected unsafe
transport/state/receipt/authorization contracts rather than introducing a media,
commerce, provider or application framework. The other Codex task's distinct
23-file draft remains intact in its own reconciliation worktree plus a complete
119163-byte patch (SHA256 `3bb2e3980a82aff3b5ae475c0ae3d7a592fa32c823cacc981b9af0ba7d94d096`).
Its alternate014 must never be combined with this branch's immutable014.

## C. Implemented behavior

- Explicit approved/ready server-side booking eligibility; validated failed
  retries close the previous booking first. Current product/destination/carrier
  checks, role/order/product locks and review revisions retain R7B safety.
  Checkout and approval never invoke booking.
- Durable booking_requested/processing/confirmed/known_rejected/unknown/
  reconciliation_required/manual states. Separate private receipts bind actor,
  order, key and payload; one-active uniqueness and transactional receipt/FK
  constraints prevent partial or duplicate attempts across concurrent orders.
- Calls outside short DB transactions, bounded fixture timeouts and leases.
  Timeout, malformed results, duplicate invoice, provider5xx/network errors,
  lost responses and failed persistence remain quarantined; no blind retry.
  Lookup absence/404 never proves no booking. Restart/replay cannot clear state.
- Current-role revocation before initiation refuses the intent. Revocation during
  an in-flight fixture call retains reference evidence privately for reconciliation
  without publishing a shipment. Late results merge current metadata rather than
  overwriting a newer staff fee/note. Recorded pickup evidence is preserved.
- Explicit manual intent and verified reference capture in the existing editor;
  supervisor-only absence and external-cancellation evidence. Cancellation pause
  precedes external action and races atomically with physical dispatch. Ordinary
  confirmation/lookup/absence cannot clear cancellation review. Only verified
  supervisor cancellation or verified existing-booking resume resolves it.
- Legacy reference pause/cancellation/resume uses current snapshots and preserves
  original JSON/provider names. Cancelled references remain in history, cannot
  dispatch, and notes/cost edits cannot silently resurrect them. Existing manual
  saves/CAS, reservation consumption and financial contracts remain.
- Private cross-date unresolved queue, scoped cursors/report/CSV filtering,
  truthful current booking/eligibility, immediate submission admission, stable
  retry keys, loading/status/errors and draft-preserving conflict recovery.
  Existing responsive classes, keyboard use and shipment-history label retained.
- Public tracking/account excludes private booking history/reasons/actors/keys/
  consignment internals. Customer private-state filtering is forbidden. Existing
  BN/EN public browsing and R7B verification labels remain; R7D is not started.

Live transport is unconditionally disabled, including constructor/environment
activation attempts. HTTP automatic mode has no real implementation; only
explicitly injected fixture adapters exercise generic processing in tests.
Fixture evidence is labelled fixture, never live automation. Steadfast remains
primary future provider; Pathao/manual remain external manual options. No provider
API/merchant capability or exactly-once remote guarantee is fabricated.

Money remains integer poisha in orders/bookings; only the fixture request boundary
converts to BDT by dividing100. No booking/reference/failure/cancellation event
collects or settles COD, cancels/refunds an order or consumes/releases stock.
Physical dispatch and explicit R7B rejection retain their established stock rules.

Migration014 is byte-for-byte unchanged. Additive015 adds receipts, revision,
mode/history/lease metadata and active uniqueness, with no fabricated backfill.
Conflicting inherited active rows fail atomically for operator review rather than
being erased/demoted. Both tables keep RLS/revoked public access. Complete private
ledger visibility is mandatory; filtered emptiness fails readiness/dispatch closed.

## D. Engineering rotations and separate review

| Rotation | Evidence, correction and disposition |
| --- | --- |
| 0 | Exact remote/worktree/environment/source/handoff inspection. Dependencies reused from identical locked tree; no install. Unchanged focused12 and types/lint pass; actual build failure isolated. Historical undefined failure unreproduced |
| 1 | Two failing fetch-stub/redaction tests proved activation and nested PII gaps. Closed transport, bounded recursive redaction and removed server reexports. Focused14/build/lint pass. Normal checkpoint4a4b3ea preserved |
| 2 | Six before-fix failures proved unknown dispatch/release, replay rejection, malformed undefined reference, unsafe not-found retry, wrong currency units and disabled-intent mutation. Corrected durable service/015 constraints, locks/receipts, current carrier and private fences. All retained cases kept |
| 3 | Processing/role/DB-failure/hard-timeout/restart/global-key/legacy and real pg.Pool tests; validated fee preservation and honest private late-result capture. Lookup-replay failure separately reproduced and corrected. UI confirmation conflict preserves unsaved draft and newer fee. Full237/focused31/native/browser8 pass. Normal checkpointc722f9b preserved |
| 4 | Separate cumulative source review reproduced ordinary confirmation clearing inherited cancellation review. Added supervisor pause/verified closure/resume and native cancellation/dispatch race. Added typed failure and late pickup-preservation regression. Full241/focused35/native/browser8/types/lint/build pass. Normal checkpoint398c529 preserved |
| 5 | Frozen-source complete regression, owner evidence, scope/secret checks and final reports-only normal checkpoint. Exact-HEAD Actions results are verified separately before final classification |

No tests/skips/assertions/axe rules, retries, auth/rate limits, timeouts or security
controls were weakened. Existing test fixtures now attest supervisor closure
before a failed-delivery rebooking, retaining every original stock assertion.
The WIP privacy test now uses an actual valid synthetic token rather than merely
checking admin data and rejection of a wrong token.

Other failures retained: artificial false-valued provider flags correctly caused
owner-preview refusal (removed those flags, not the guard); a native fixture
variable collided with an existing name (renamed it); a retained UI-history label
was renamed by WIP (restored original label). Superseded full browser runs stopped
after proven safety findings are partial evidence, not acceptance counts.
Formatting noise in API modules was removed with canonical Prettier equality.

The separate accumulated-source review found no remaining new in-scope Critical/
High defect after corrections. This is an internal independent-perspective pass,
not third-party certification. Reviewed role→order→stable-product locking, receipt
rollback, post-call ownership/lease checks, unknown/cancel fences, stock/COD,
legacy JSON, snapshots, RLS visibility, privacy, current UI eligibility/drafts and
strict disabled-provider contracts. See ops runbook for operational boundaries.

## E. Validation and exact commands

Local runtime: retained checksum-verified Node24.22.2/V8 13.6.233.17-node.63;
installed project dependency/lockfiles unchanged. Prefix:
`env PATH=/tmp/gram-r6-ci-recovery-20261107/node-v24.22.2-linux-x64/bin:$PATH`.
Browser commands also set NEXT_TELEMETRY_DISABLED=1. All mutations are owned
synthetic disposable PGlite or network-disabled PostgreSQL17.11 fixtures.

```text
npm test
npm run typecheck
npm run lint
NEXT_TELEMETRY_DISABLED=1 npm run build
node --import tsx --test tests/r7c-recovery.test.ts tests/r7c-courier-dispatch.test.ts tests/r7c-adapter-safety.test.ts tests/r7c-migration.test.ts tests/r7c-safety-migration.test.ts
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- tests/e2e/r7c-dispatch.spec.ts tests/e2e/r5-delivery.spec.ts
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- --project=desktop
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- --project=mobile
CHROMIUM_PATH=/usr/bin/chromium R6_MFA_BROWSER_TEST=true npm run test:e2e -- --config=playwright.r6-mfa.config.ts --project=desktop
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- tests/e2e/r6-origin-regression.spec.ts tests/e2e/storefront.spec.ts --project=desktop
CHROMIUM_PATH=/usr/bin/chromium npm run verify:owner-preview
node scripts/verify-r6-startup.mjs
node scripts/verify-r5-review-postgres.mjs
node scripts/verify-r6-identity-postgres.mjs
node scripts/verify-r6-postgres.mjs
node --import tsx scripts/scan-committed-secrets.ts
node --import tsx scripts/verify-r6-security-versions.ts
npm audit --omit=dev --json
npm audit --json
git diff --check
git diff --cached --check
```

- Full Unit/API **241 pass/0 fail/0 skip**:206 retained +35 R7C. Focused35
  overlaps this count; it is not35 additional unique full-suite cases.
- Combined targeted desktop/mobile **8/0/0** (4 new R7C +4 retained delivery).
- Full desktop **75 pass/0 fail/3 intentional skips**; mobile **75/0/3**.
  Total150 pass, six unchanged viewport/project skips. No new skips. Dedicated
  MFA **1/0/0**; retained focused login/checkout/admin **16/0/0**; guarded owner
  preview lifecycle **1/0/0**. Focused/browser counts overlap full coverage.
- Build, TypeScript, ESLint, offline version/secret and whitespace gates PASS.
- Native PostgreSQL: booking/stock/role-revocation/cancellation concurrency and
  filtered-reader RLS PASS; identity/MFA retirement visibility PASS; actual
  migration/adoption/rollback/ledger/encrypted archive tamper refusal and
  pg_dump/pg_restore preservation PASS.
- Production audit **0 advisories**; complete audit **8 moderate,0 high/critical**,
  expected exit1. Existing development advisory/peer debt remains unsuppressed.

Supported escalated execution is required for working Node child IPC/build/Git
subprocesses and browser sockets in this environment. No flag/security/network
workaround is used. Local Chromium155 differs from CI's pinned bundled browser;
both local and exact-SHA CI are required. The official raw-log redirect host is
blocked. Approved API metadata/Checks annotations are used; no host bypass,
token request or policy/permission change. No external protected preview access
has been verified. Automated axe coverage is not every assistive technology.

Historical exact-SHA CI evidence:
- [R7B42438126510](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42438126510):
  b057a1d, both jobs SUCCESS, independently reread.
- [Checkpoint142452247939](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42452247939):
  4a4b3ea, PostgreSQL SUCCESS/quality FAILURE; Checks identify the restored label
  regression (desktop72 pass/1 fail/3 skip).
- [Checkpoint242454012730](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42454012730):
  c722f9b, PostgreSQL SUCCESS/quality FAILURE at Unit/API. API annotations expose
  only exit1; case/stack unavailable at allowed hosts. Root cause is unknown and
  is not attributed to a native crash or subsequent cancellation correction.
- [Checkpoint342454951981](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/42454951981):
  398c529, job conclusions are independently reread in the final checkpoint.
  Do not infer final success from a running job or an earlier passing step.

## F. Operational limits and owner decisions

Live provider activation, current official API capability verification, merchant
credentials/approval, lookup/absence/cancellation procedures, coverage/pricing,
operator training, escalation/retention SLA and staging/persistent migration
approval remain external gates. No real account recovery, production MFA key
change, persistent restore, real booking, merge or deployment is authorized.

Unknown outcomes require independent reconciliation, never expiry-based retries.
Pause in the app before external cancellation. Supervisor decisions do not
prove undocumented provider behavior. The app cannot prevent a human from
creating duplicate parcels in an external portal. A green generic R7C gate is
not real-provider validation, external security certification or release approval.
See [R7C_COURIER_OPERATIONS.md](R7C_COURIER_OPERATIONS.md).

## G. GitHub checkpoints, preservation and review pack

Normal pushes, never force/rewritten history:
1. Original WIP0309a9c9cf08ee0534b977db3bd174ce63be6dc1 preserved as ancestor.
2. 4a4b3eaf1b9460ec4733ca2e84b5dbedb45ca1ca — boundary/closed live adapter.
3. c722f9b33256aabb40939f7ea285281327c82778 — durable state/UI/receipt safety.
4. 398c529f73be7154a7947e4160241a8dc3d6daad — cancellation fence/review safety.
5. Final reports-only checkpoint is pinned after actual normal commit/push/CI.

Main b3f8a811152072fd23128a23940c7b33c83ac367, PR12/source
fac87a96beb226cb5e9b3186428ea340cdd54d89, original R6 branch
0307bbef87c203d34eea8ce074fd28256d0cc926 and reconciliation b057a1d with its
separate draft are retained. Final remote equality, clean worktree and protected
refs are reread; no unknown untracked file is deleted. Root package/lock,
hosting-preview/ and design-studies/ are unchanged. Existing migrations001–013
stay unchanged from R7B; published WIP014 is byte-for-byte preserved, with015
the only additive recovery migration.

Current runtime fingerprint:
`913c562a327b9452ba9b7fee0cfc760ea9c958f87c0416ea794d79650b095b47`.
The guarded owner preview independently matched it; external requests were empty.
Twenty genuine views (14 owner-profile +6 R7C desktop/mobile states) are retained.
The agent inspected actual mobile cancellation and desktop unknown screenshots.
Genuine current-source owner/dispatch captures, manifests, full new-file binary
patch, bundle and curated actual logs/CI evidence accompany the final report.
Loopback4182 is an internal test path, not a claimed owner-accessible external
URL. Original Codespace/preview access is not invented or weakened. Owner design
review remains required before visual redesign or production publication.

## H. Next-stage handoff — STOP

R7C generic/manual dispatch safety and all local acceptance gates are complete.
Final exact-SHA CI must still be independently confirmed before acceptance. Do not redo R7A/R7B, recreate the WIP,
combine alternate014 migrations or overwrite the reconciliation draft.
Next milestone is **R7D truthful customer tracking**, NOT STARTED. Its starting
point is the final delivered R7C branch/SHA after the owner's independent review
and explicit authorization. Production/provider/governance gates remain separate.

## I. Final classification

**Implementation complete; external verification pending** until the final
checkpoint independently confirms all local gates and BOTH exact-HEAD Actions
jobs SUCCESS. Only then may the delivered report classify **Milestone fully
verified**, limited to this authorized generic/manual R7C scope. No production
release, provider activation, owner design approval or next milestone is implied.
