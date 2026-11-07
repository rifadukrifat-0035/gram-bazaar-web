# R6 workspace reconciliation — 2026-11-07 (Asia/Dhaka)

## Preserved source and remote identity

- Original branch: `feat/r6-production-readiness` at `0307bbef87c203d34eea8ce074fd28256d0cc926`. Clean worktree; no staged or untracked source work found. Remains untouched in `/workspace/gram-bazaar-web`.
- Common base and remote main: `b3f8a811152072fd23128a23940c7b33c83ac367`.
- Fetched branch `feat/r6-work-completion` and PR #12 head both resolve to `fac87a96beb226cb5e9b3186428ea340cdd54d89`. This is newer than the uploaded `00010536` checkpoint, including PostgreSQL recovery-hash restore and dependency floor checks.
- Neither implementation contains the other's commit: they diverged at the R5 merge. No blanket cherry-pick, merge, reset, remote alteration or existing-branch push was performed.
- Separate worktree `/workspace/gram-bazaar-r6-reconciled`, branch `feat/r6-reconciliation-20261107`, starts from the exact fetched remote head.
- Verified full-history original bundle `/tmp/gram-r6-recovery/local-r6a.bundle`; complete commit patch `/tmp/gram-r6-recovery/local-r6a.patch` includes newly added files. Remote history also preserved in `/tmp/gram-r6-recovery/remote-r6-before-reconciliation.bundle`. Initial staged/unstaged patches and untracked inventory are empty.

## Every original R6A changed file

| Original file | Review disposition |
| --- | --- |
| `.env.example` | Conflicting/obsolete: APP_ENV and indexing/MFA flags belong to the old config model; retain the newer environment contract. |
| `app/[[...path]]/page.tsx` | Useful: carry the generic outage text; preserve newer strict resource routing and metadata. |
| `app/api/[...path]/route.ts` | Useful: carry explicit unsupported-method exports; preserve ensureRuntimeConfig and new auth. |
| `docs/PROGRESS.md` | Historical: original commit and bundle retained; use the newer R6 progress records instead. |
| `docs/R6_REQUIREMENTS_MATRIX.md` | Historical: old starting-point gap matrix is superseded by remote R6 progress/readiness. |
| `docs/R6_SECURITY_REVIEW.md` | Historical: retain in backup; current acceptance belongs in newer review documents. |
| `lib/api/business-errors.ts` | Already implemented: newer request.ts safe-message allowlist and typed API errors are retained. |
| `lib/api/handlers.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/api/request.ts` | Mixed: exact MIME, streamed bounds, origin/error protection already implemented. Adapt method, UTF-8, object-body, length-format and reader-lock improvements only. |
| `lib/cart-domain.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/db.ts` | Mixed/conflicting: keep newer checksum ledger and advisory locks; carry bounded pool/timeouts only. |
| `lib/domain.ts` | Already implemented: remote uses existing jitless zod-config. |
| `lib/gallery.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/inventory.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/keyset.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/media-cursor.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/media-list.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/outbox.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/purchase-rules.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/reporting.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/runtime-config.mjs` | Conflicting: do not introduce a parallel runtime config or weaken newer strict production/E2E checks. Carry error redaction into lib/config.ts. |
| `lib/security-policy.ts` | Useful: adapt nonce policy and live-domain HSTS gating to the newer environment contract. |
| `lib/shipments.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/shipping-rules.ts` | Useful adaptation: keep module/schema behavior; import the newer existing jitless zod-config before constructing schemas. |
| `lib/validation.ts` | Already implemented: use newer lib/zod-config.ts, no parallel wrapper. |
| `next.config.ts` | Mixed: retain remote COOP/CORP/permissions headers, use a nonce proxy for pages, script-denying fallback for other resources, no-referrer and configured-domain HSTS. |
| `package.json` | Conflicting: do not restore an old startup/config script stack; dependency manifest and lockfile unchanged. |
| `proxy.ts` | Useful: adapt request/response nonce policy; include all document routes even IDs ending in image extensions. |
| `scripts/check-config.mjs` | Conflicting: old runtimeConfig-specific command not imported. |
| `scripts/setup.ts` | Useful: deny PostgreSQL/production demo seed and owner-upsert before initialize; redact failure logs. |
| `scripts/start.mjs` | Conflicting: retain remote start contract rather than add old parallel config. |
| `tests/e2e/r6-security.spec.ts` | Useful: restore real nonce/hydration/injected-script/HTTP boundary browser coverage. |
| `tests/r6-config.test.ts` | Mixed: do not import obsolete APP_ENV expectations; adapt useful adversarial cases in tests/r6-reconciliation.test.ts. |

## Baseline on the actual newer source

- Clean `npm ci`, all 148 Unit/API tests, TypeScript, existing offline secret scanner and dependency-version floor gate passed locally before changes.
- The secret scanner initially could not spawn Git inside the restricted sandbox; the supported escalated read-only execution passed without scanner changes.
- `gh run view 42319556055 --repo rifadukrifat-0035/gram-bazaar-web ...` returned API `Forbidden`. No authenticated GitHub connector is offered. Git fetch works, but no current Actions conclusion is inferred from it or from historical documentation.
- Prior source documentation reports green historical runs. Those are historical assertions, not independently rechecked CI evidence in this workspace.

## Acceptance and operational limits

Validation logs are kept under `/tmp/gram-r6-recovery/`. Reconciled acceptance is recorded in `R6_PROGRESS.md` and `R6_RELEASE_READINESS.md` after actual checks finish.

The newer MFA keyring, versioned recovery hashes, session fail-closed behavior, privacy export/consent, checksum migrations, recovery rehearsal, noindex and R1–R5 behavior are retained. No schema/history/dependency changes are imported from the older branch. No source in `hosting-preview/` or `design-studies/` is changed.

No production data, Supabase connection, secret provisioning, key retirement, merge, main change or deployment is authorized by this reconciliation. The original task's provider/staging/legal/manual-accessibility/owner recovery gates remain open.

## Reconciliation file inventory

No files are deleted or renamed. Package manifest/lockfile and migrations remain exactly as fetched.

| File | Purpose |
| --- | --- |
| `.github/workflows/r6-verification.yml` | Run the existing read-only checks on safe reconciliation branches as well as the original PR branch. |
| `README.md` | Remove unsafe/outdated PostgreSQL seed and local-production override instructions. |
| `app/[[...path]]/page.tsx` | Generic public catalogue outage text. |
| `app/api/[...path]/route.ts` | Explicit JSON denial for unsupported API methods. |
| `app/layout.tsx` | Dynamic nonce-aware document/not-found rendering and trusted initial language. |
| `docs/DEPLOYMENT.md` | Production seed refusal, correct repository/review state and remaining staging gates. |
| `docs/R6A_CSP_NONCE_REVIEW.md` | Actual nonce implementation, supported directives and remaining staging limits. |
| `docs/R6_PROGRESS.md` | Exact recovery, source, validation and safety evidence. |
| `docs/R6_RELEASE_READINESS.md` | Separate verified local code from unverified CI/production approval. |
| `docs/R6_WORKSPACE_RECONCILIATION.md` | Every old-file disposition, preserved checkpoints and this inventory. |
| `lib/api/handlers.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/api/request.ts` | Method, length-format, UTF-8, JSON-object and reader-lock boundaries; no-referrer. |
| `lib/cart-domain.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/config.ts` | Redact raw configuration values from thrown diagnostics. |
| `lib/db.ts` | Bound pool connections and connection/query/idle timeouts without replacing migrations. |
| `lib/gallery.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/inventory.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/keyset.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/media-cursor.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/media-list.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/outbox.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/purchase-rules.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/reporting.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/security-policy.ts` | Nonce script/style policy, script-denying fallback and live-domain HSTS decision. |
| `lib/shipments.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `lib/shipping-rules.ts` | Use the existing newer jitless Zod wrapper without changing domain schemas or behavior. |
| `next.config.ts` | Keep defensive headers, integrate fallback CSP and safe HSTS, omit powered-by. |
| `proxy.ts` | Fresh per-request nonce, matching request/response policy, trusted locale, private no-store. |
| `scripts/setup.ts` | Refuse production/PostgreSQL demo setup before connecting and redact failures. |
| `tests/e2e/r6-security.spec.ts` | Actual browser nonce/hydration/HTML injection/SSR locale and HTTP boundaries. |
| `tests/r6-reconciliation.test.ts` | Adversarial parser/method/header/config/seed refusal regression tests. |
| `tests/r6-security.test.ts` | Retain existing security assertions; require script-denying fallback and domain-gated HSTS. |

## Adversarial review during reconciliation

- **Medium, XSS defense in depth:** newer HTML still allowed arbitrary inline scripts. Ported the nonce mechanism and proved a parser-inserted untrusted script is blocked while legitimate commerce/MFA hydrate. Inline style attributes remain a documented compatibility exception.
- **High, operational accident path:** an operator invoking demo setup with a PostgreSQL binding could reach demo seeding/owner upsert. Added refusal before initialize; synthetic unreachable-URL probe proves no connection or credential log. This was an operator workflow risk, not an unauthenticated API exploit.
- **Medium, diagnostic privacy:** invalid configuration could embed raw origin/URL values in thrown errors even though HTTP sanitized them. Redacted at source; synthetic canary test proves it.
- **Low, protocol consistency:** malformed/non-object JSON and unsupported methods now fail with explicit 400/405 instead of reaching handler assumptions. UTF-8 byte bounds remain enforced.
- **Self-review correction:** static not-found documents would lack fresh nonces; root layout is now explicitly dynamic. Server language is derived from the overwritten trusted path header, while existing client language switching is retained.
- **Routine validation correction:** initial helper name `useHsts` triggered React hook lint rules despite being a pure server predicate; renamed to `isHstsEnabled` and reran lint/build. No lint rules or security assertions were disabled.
- **Residual:** complete-database MFA retirement visibility, owner total-factor-loss recovery, real Supabase/RLS/storage restore, HTTPS/CDN/proxy/cache capacity and external/manual assessment remain release gates. Newer keyring behavior is preserved, not certified for operational retirement by this reconciliation.

## New controls deliberately deferred rather than lost

Some old runtime-config features are new, not exact duplicates: APP_ENV profiles,
explicit TLS/role/placeholder URL requirements, NEXT_PUBLIC secret-like binding
checks and a startup wrapper. They remain preserved in the original branch and
complete patch. Their configuration model conflicts with the newer NODE_ENV
and marker-verified E2E contract, so this reconciliation does not blindly
activate them or claim that the newer runtime enforces them. Dedicated real
roles/TLS, verified secret boundaries and fail-fast deployment startup remain
explicit R6 review/implementation gates. No production settings were inspected
or changed to resolve those differences.


Final header-refinement validation: focused desktop/mobile nonce, hostile-origin and retained design **22/22 PASS** (31.1s); dedicated newer MFA enrollment/recovery/replay **1/1 PASS** (6.0s). Final Node suite **155/155 PASS**; typecheck, lint and rebuilt application PASS. GitHub full CI remains unverified because API access is Forbidden.
