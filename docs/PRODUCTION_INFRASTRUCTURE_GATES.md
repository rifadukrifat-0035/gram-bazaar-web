# Production Infrastructure Gates

Date: 2026-11-09 (Asia/Dhaka)

This document defines evidence required before production infrastructure can be approved. Nothing here asserts that the live environment already satisfies these gates.

## Supabase / PostgreSQL readiness

| Gate | Required evidence | Current status |
| --- | --- | --- |
| PostgreSQL compatibility | Migrations 001–016 apply on target version | Engineering only; real target unverified |
| Migration ledger | Exact checksums match repository | Engineering only |
| Runtime DB role | Custom least-privilege, non-superuser identity | OPEN |
| Migration role | Controlled role able to perform approved DDL | OPEN |
| RLS/grants | Direct verification against real target | OPEN |
| Runtime connection | Pooler/direct mode chosen for actual host | OPEN |
| TLS | SSL enforcement + `verify-full` validated | OPEN |
| Connection limits | Load/concurrency compatible with runtime pool | OPEN |
| Backups | Real backup policy and successful off-site/export evidence | OPEN |
| Restore | Non-destructive restore rehearsal to separate target | OPEN |
| RPO/RTO | Owner-approved recovery objectives | OPEN |
| Storage/media | Permissions, retention and backup behavior | OPEN |
| MFA keys | Production ownership, rotation and emergency process | OPEN |
| Logging | Retention, PII minimization and operator access | OPEN |

### Current Supabase Free limitation

Supabase states Free projects do not receive automatic backups and may pause after low activity. A real production GO therefore needs an explicit recovery strategy; disposable PostgreSQL CI does not satisfy this gate.

### Connection guidance

Current Supabase documentation recommends a shared transaction pooler for serverless/edge functions and direct connections for migrations/pg_dump/restore. Runtime and operator connections should be treated as distinct trust paths.

Official references:
- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits
- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/ssl-enforcement
- https://supabase.com/docs/guides/platform/network-restrictions

## Hosting gates

Required evidence before production:
- approved hosting provider/plan;
- exact Node runtime compatibility with Next.js 16;
- HTTPS and redirect behavior;
- correct public domain;
- trusted-origin behavior;
- CSP/security headers;
- HSTS decision after subdomain inventory;
- environment-secret storage and access policy;
- deployment rollback;
- health/readiness monitoring;
- log retention;
- resource/usage limits;
- access-control and release permissions.

No hosting account/resource was created in this assessment.

## Production secrets gates

Required owner/operator decisions:
- who can read/write secrets;
- how MFA encryption keys are generated/stored;
- active/previous key rotation procedure;
- DB credential rotation;
- courier credentials;
- emergency revocation;
- audit trail.

Never store production secrets in Git, docs, screenshots or owner-review artifacts.

## Backup/recovery gates

Before GO:
1. Define RPO/RTO.
2. Produce a real logical backup or provider backup according to approved plan.
3. Store backup outside the primary failure domain.
4. Restore to a separate non-production target.
5. Run integrity checks.
6. Record exact restore evidence.
7. Document operator steps and rollback.

Current R7H pg_dump/pg_restore checks prove only that repository migrations/data can survive a disposable test rehearsal.

## Media/storage gates

If production product media uses external object storage, verify:
- write permissions only for authorized admin paths;
- public/read strategy;
- metadata stripping pipeline;
- deletion/retention;
- backup implications;
- cache behavior;
- file-size/type limits;
- no customer PII in public objects.

No production media storage configuration was inspected or changed.

## Courier/provider gates

Keep automated courier integrations disabled until:
- merchant account is approved;
- official API access is confirmed for the specific merchant;
- credentials are issued and securely stored;
- rate/weight/COD terms are confirmed;
- staging/sandbox availability is known;
- unknown-result reconciliation is operationally accepted;
- owner authorizes activation.

Public Steadfast information confirms merchant activation/verification, nationwide service claims, COD/returns terms and API availability for business customers, but not Gram Bazaar's specific credentials, rate card or API entitlement.

Official references:
- https://steadfast.com.bd/business
- https://steadfast.com.bd/terms-and-condition
- https://steadfast.com.bd/coverage

## Accessibility/operations external gates

Still required:
- manual NVDA/VoiceOver/TalkBack review;
- browser zoom;
- physical mobile device acceptance;
- monitoring/alerting;
- operator incident procedure;
- owner review of all public business copy/media.

## Blocking issues

Every OPEN item above remains a Gate C blocker.

## Safe next action

After owner approval, provision a protected non-production environment first. Production access remains a separate authorization event.
