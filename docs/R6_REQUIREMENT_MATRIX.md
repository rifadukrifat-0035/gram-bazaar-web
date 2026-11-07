# R6 finalization requirement matrix

Starting remote source verified 2026-11-07 (Asia/Dhaka):
`47ec023c8df287f24fde3d4ae803574ef36b281c`, clean reconciliation branch.
Native Git confirms main `b3f8a811`, PR #12 Git head/source `fac87a96` and original
local R6 `0307bbe` preserved. Live PR draft/open state and exact-head Actions
conclusions cannot be read without approved API access. Historical 175/128
results are baseline evidence, not automatic acceptance of this mission.

Status terms below distinguish source/test evidence from operational approval.
Fresh final-source acceptance is recorded in R6_FINAL_SIGNOFF_REPORT.md. These
are distinct internal review passes, not independent human certification.

| Requirement | Status | Evidence / remaining gate |
| --- | --- | --- |
| R6A production startup, HTTPS, certificate verification, origins and secret boundaries | Implemented and independently tested | Phase mismatch and API/warmed-DB parity regressions reproduced/fixed; final built positive/negative, 191 Unit/API and 130 full browser passes |
| Nonces/CSP/headers/CSRF/XSS and private cache policy | Implemented and independently tested | Retained nonce/origin/XSS and private-cache assertions pass in both fresh full browser projects |
| Request method/MIME/UTF-8/JSON/stream bounds and redacted errors | Implemented and independently tested | Fresh Unit/API and browser adversarial method/MIME/stream/origin/error assertions pass |
| R6B async password/session/role enforcement, signup transactions and identity races | Implemented and independently tested | Native PostgreSQL account-lock rotation/revocation and RLS tests plus real MFA browser pass; role/customer boundaries in full acceptance |
| Staged key compatibility and complete-visibility retirement diagnostic | Implemented and independently tested | Native complete-visibility/read-only/RLS denial/disabled-pending-factor tests pass; no actual retirement authorized |
| Real enrollment, key custody and operational key retirement | External/owner approval required | Real keys/accounts and worker-drain/escrow/backup need separate approval; locally tested diagnostics never authorize removal |
| Multi-merchant tenancy | Not applicable | Current declared architecture is one merchant. Customer ownership and staff roles are enforced; no unimplemented multi-tenant guarantee |
| R6C migration history/checksum/lock/transaction integrity | Implemented and independently tested | Gap/checksum/adoption/concurrency/rollback and actual maintenance CLI pass on owned native PostgreSQL and PGlite |
| Schema-aware, non-mutating readiness and authenticated archive helpers | Implemented and independently tested | Built valid liveness/unready DB controls, schema refusal, AES-GCM tamper checks and actual pg_dump/pg_restore pass |
| Intended hosted role/RLS, Supabase clone/Storage/off-site recovery/RPO/RTO | External/owner approval required | Only owned disposable fixtures allowed; provider project, custodians and representative rehearsal not authorized |
| R6D account/guest/export privacy and imported legacy JSON | Implemented and independently tested | Imported address object leak reproduced then fixed across me/account/export; storage and Bengali/English legacy strings preserved |
| Privacy review queue, consent and non-destructive retention preview | Implemented and independently tested | 191 Unit/API, privacy/consent/full commerce browser and read-only review controls pass; no erasure performed |
| Legal retention/erasure execution and host access-log/privacy policy | External/owner approval required | No deletion is executed; merchant/legal/third-party policies require decisions |
| R6E localized metadata, private canonical omission, noindex/robots | Implemented and independently tested | Localized metadata/robots/private canonical tests pass; actual synthetic preview noindex verified; no indexing activated |
| Public indexing, sitemap/structured claims and field CWV | External/owner approval required | Confirmed domain/content and publication approval required; no speculative business claims or indexing activation |
| R6F automated contrast/WCAG tags, six widths, keyboard/focus/dialogs | Implemented and independently tested | 130 full browser passes include six widths, keyboard/dialog/focus, unexcluded axe; 14 preview scans have zero reported violations but incomplete rules remain |
| Manual assistive technology, physical devices and broader engines | Missing or partially implemented | No independent NVDA/VoiceOver/TalkBack or physical-device certification; report actual available automation only |
| R6G dependency/secret gates, minimized events, CI source and operations | Implemented and independently tested | Scoped secret/version gates pass; production audit 0, full audit 8 moderate dev nodes; unsupported lint peers remain open |
| Current exact-SHA Actions and live branch governance | External/owner approval required | api.github.com absent from enforced revision 1; no callable GitHub connector. No alternate host/routing bypass; settings proposal still unapplied |
| Safe owner-preview launcher and synthetic accounts | Implemented and independently tested | Four refusal unit fixtures and 1 actual lifecycle/commerce/permission/cleanup integration pass; 14 screenshots |
| Externally reachable protected root-app preview | External/owner approval required | Owner confirms no Desktop or protected provider; root source screenshot pack verified, externally reachable protected target not provisioned |
| R6H whole-system final signoff | Missing or partially implemented | Two internal rotations and third source pass recorded; fresh exact-head CI and human/provider/recovery gates remain open |

| Additional requirement | Status | Evidence / remaining gate |
| --- | --- | --- |
| Approved total-factor-loss and factor-replacement implementation | Missing or partially implemented | Existing one-time recovery login works; emergency/replacement protocol, identity proof and custodians undecided. No password-only bypass invented |
| New upload decode/privacy/resource limits | Implemented and independently tested | 7 adversarial cases; 2 MB PNG/JPEG/WebP, 16 MP, 2400px normalization and metadata removal; legacy rows untouched |
| Admin identity loading/error/retry | Implemented and independently tested | Before/after real browser regression, desktop/mobile and isolated preview; authorization retained |

The phrase independently tested means a separate source/adversarial review pass
by the same implementation agent. Automation is sufficient for these bounded
local controls, not hosted grants, native assistive technology or release approval.
R6H remains incomplete because the undecided owner recovery implementation and
external exact-head/operational gates cannot be manufactured by local test results.
