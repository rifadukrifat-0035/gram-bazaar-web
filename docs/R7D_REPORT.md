# R7D — Recorded customer order tracking

## A. Scope and source

Continuation branch: `feat/r7d-r7h-final-development`. Starting/fetched R7C
`8d76242cf2fa95dd3f451514adb4554d43bb37b5`; independently reread run42455885577,
both jobs SUCCESS. The owner's 2026-11-08 R7D–R7H mission authorizes sequential
milestones after gates. Historical approval stops in prior reports are superseded.

## B–D. Implementation and reuse

Retained private POST/token lookup, authenticated account ownership/pagination,
R7B review events, R7C durable bookings, manual shipment records and existing
bilingual routes/styles. Added one allowlisted customer timeline shared by
tracking and account history, last recorded timestamp, current event indication,
internal/manual source labels, loading admission and stale-response protection.
Private code is masked and never placed in a URL. Editing credentials clears old
results. No synthetic intermediate stage, approval, live location or ETA is added.
Current pending verification stays a banner; no unrecorded timestamp is backdated.

The same authorized SQL snapshot reads order/review/booking/shipment histories;
explicit projection drops private history/reasons/actors/provider payloads. Account
rows remain ownership scoped. Source vocabulary includes future in-transit and
out-for-delivery labels but no unverified provider event is ingested. Polling,
webhooks and real courier calls remain disabled. No migrations/package changes.
The continuation branch is added to the existing complete CI workflow.

## E–G. Adversarial review and corrections

- Reproduced nested-object leakage in inherited publicShipment: focused6pass/1fail.
  Now strings are bounded and statuses/dates validated; regression7pass.
- Unexcluded page axe exposed existing header visible badge/name mismatch and
  announcement/preview text outside landmarks. Fixed bilingual counted bag name
  and named regions. Four retained exact-name selectors now require the count;
  no assertion or accessibility rule was removed. Same8 browser cases now pass.
- Separate source pass checked SQL authorization/snapshot boundaries, current
  versus historical evidence, malformed dates/unknown states/prototype names,
  response allowlists, stable event ordering, stale request admission, account
  user cleanup and preserved booking/stock/COD fences. Removed an inferred initial
  verification timestamp rather than fabricating legacy state.
- New test harness errors preserved: wrong `/track` instead of existing `/tracking`
  route (owned run interrupted); unscoped alert also matched Next.js route announcer
  (scoped to the lookup form). Neither was called an application defect or a pass.
- Sandbox child-process runner/scanner failed with limited diagnostics; supported
  escalated execution used unchanged tools and restrictions, no test suppression.

Separate review is an internal independent-perspective pass, not external audit.
No unresolved new in-scope Critical/High source defect after these corrections.

## H–I. Validation and delivery

Local focused Unit/API7/0/0; full Unit/API248/0/0 (241 retained+7); focused browser
8/0/0 (four scenarios per desktop/mobile, also part of full regression). Actual
private-token access/errors, hold/resume/approval, unknown manual booking,
authenticated history, keyboard, stale replies, unexcluded axe and overflow tested.
TypeScript, ESLint, production build and offline security-version gate pass.
Final full-browser/source scan/commit/remote/CI evidence is pending until recorded
in the durable continuation handoff and external checkpoint; no future pass is
implied by this report. Logs: `/tmp/gram-r7d-r7h-20261108/r7d-*.log`.

Commands (Node24.22.2 retained runtime; browser uses local Chromium155):

```text
node --import tsx --test tests/r7d-tracking.test.ts
npm test
npm run typecheck
npm run lint
NEXT_TELEMETRY_DISABLED=1 npm run build
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- tests/e2e/r7d-tracking.spec.ts
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- --project=desktop
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e -- --project=mobile
node --import tsx scripts/scan-committed-secrets.ts
node --import tsx scripts/verify-r6-security-versions.ts
git diff --check
```

All mutating tests use owned disposable PGlite. CI retains native offline
PostgreSQL, MFA, backup/restore and full quality gates. Raw official log-host access
remains restricted; allowed GitHub API run/job/Checks evidence is used honestly.

## J–K. Limits and classification

Implementation/local focused gates complete; full acceptance pending final gates.
No live courier event/ETA/map, external provider contract, production migration,
main merge, deployment or release approval. Legacy missing events remain missing.
Owner review, actual provider/merchant operations, manual assistive technology and
protected external preview access remain external gates. R7E may start only after
R7D exact-HEAD CI is confirmed successful.
