# R6 finalization requirement matrix

Starting remote source verified 2026-11-07 (Asia/Dhaka):
`47ec023c8df287f24fde3d4ae803574ef36b281c`, clean reconciliation branch.
Native Git confirms main `b3f8a811`, PR #12 Git head/source `fac87a96` and original
local R6 `0307bbe` preserved. Live PR draft/open state and exact-head Actions
conclusions cannot be read without approved API access. Historical 175/128
results are baseline evidence, not automatic acceptance of this mission.

Status terms below distinguish source/test evidence from operational approval.
Rotation 2 and the final signoff will replace pending acceptance notes.

| Requirement | Status | Evidence / remaining gate |
| --- | --- | --- |
| R6A production startup, HTTPS, certificate verification, origins and secret boundaries | Implemented but not sufficiently tested | New production-phase NODE_ENV mismatch regression reproduced and fixed; focused fixture tests pass; full built/browser acceptance pending |
| Nonces/CSP/headers/CSRF/XSS and private cache policy | Implemented but not sufficiently tested | Existing architecture retained; fresh adversarial browser acceptance pending |
| Request method/MIME/UTF-8/JSON/stream bounds and redacted errors | Implemented but not sufficiently tested | Retained request boundaries; fresh complete acceptance pending |
| R6B async password/session/role enforcement, signup transactions and identity races | Implemented but not sufficiently tested | Source re-reviewed; account-first locking and all-role MFA retained; native regression pending |
| Staged key compatibility and complete-visibility retirement diagnostic | Implemented but not sufficiently tested | Read-only bounded repeatable snapshot and fail-closed RLS behavior retained; native regression pending |
| Real enrollment, total-factor-loss owner recovery and operational key retirement | External/owner approval required | Identity/custody/escrow/maintenance protocol and explicit authorization remain required; no password-only bypass |
| Multi-merchant tenancy | Not applicable | Current declared architecture is one merchant. Customer ownership and staff roles are enforced; no unimplemented multi-tenant guarantee |
| R6C migration history/checksum/lock/transaction integrity | Implemented and independently tested | New non-prefix journal rejection reproduced then passed in disposable PGlite; native PostgreSQL full acceptance pending |
| Schema-aware, non-mutating readiness and authenticated archive helpers | Implemented but not sufficiently tested | Retained source, additional journal checks; final real HTTP and native restore acceptance pending |
| Intended hosted role/RLS, Supabase clone/Storage/off-site recovery/RPO/RTO | External/owner approval required | Only owned disposable fixtures allowed; provider project, custodians and representative rehearsal not authorized |
| R6D account/guest/export privacy and imported legacy JSON | Implemented and independently tested | Imported address object leak reproduced then fixed across me/account/export; storage and Bengali/English legacy strings preserved |
| Privacy review queue, consent and non-destructive retention preview | Implemented but not sufficiently tested | Existing flows retained; fresh acceptance pending |
| Legal retention/erasure execution and host access-log/privacy policy | External/owner approval required | No deletion is executed; merchant/legal/third-party policies require decisions |
| R6E localized metadata, private canonical omission, noindex/robots | Implemented but not sufficiently tested | Existing preview policy retained; fresh source/browser/performance evidence pending |
| Public indexing, sitemap/structured claims and field CWV | External/owner approval required | Confirmed domain/content and publication approval required; no speculative business claims or indexing activation |
| R6F automated contrast/WCAG tags, six widths, keyboard/focus/dialogs | Implemented but not sufficiently tested | Existing unexcluded axe and responsive tests retained; fresh full acceptance pending |
| Manual assistive technology, physical devices and broader engines | Missing or partially implemented | No independent NVDA/VoiceOver/TalkBack or physical-device certification; report actual available automation only |
| R6G dependency/secret gates, minimized events, CI source and operations | Implemented but not sufficiently tested | Fresh advisory review still eight moderate dev nodes; upstream peer ranges block a safe blind ESLint major bump; final gates pending |
| Current exact-SHA Actions and live branch governance | External/owner approval required | api.github.com absent from enforced revision 1; no callable GitHub connector. No alternate host/routing bypass; settings proposal still unapplied |
| Safe owner-preview launcher and synthetic accounts | Implemented and independently tested | Loopback/development/credential/public-bind guard tests pass; actual UI and lifecycle acceptance pending |
| Externally reachable protected root-app preview | External/owner approval required | No authorized hosting identity or verified protected commercial plan. Shared-desktop tools absent; local browser/screenshot fallback being verified |
| R6H whole-system final signoff | Missing or partially implemented | Rotation 2 full acceptance and third source review pending; independent human/provider/production gates cannot be self-certified |
