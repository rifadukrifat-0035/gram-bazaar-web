# Staging Connection Security

Date: 2026-11-09 (Asia/Dhaka)

## Trust boundaries

Gram Bazaar uses two deliberately separate PostgreSQL paths.

### Request-serving runtime path

Purpose: normal application reads/writes only.

Required properties:
- custom LOGIN role;
- membership in `gram_bazaar_runtime`;
- NOSUPERUSER;
- NOCREATEDB;
- NOCREATEROLE;
- NOBYPASSRLS;
- no schema CREATE;
- no table/database ownership;
- required business-table DML/sequence access only;
- no privilege on the operator-owned `schema_migrations` ledger;
- RLS policy scoped to the runtime capability role;
- serverless mode uses one application-side pooled connection per warm instance.

### Operator migration/recovery path

Purpose: approved schema migrations, dump/restore and recovery only.

Required properties:
- separate operator-controlled identity;
- never exposed to application request workers;
- never placed in `NEXT_PUBLIC_*`;
- never stored in source;
- used only during a separately authorized operation;
- direct/session connection chosen according to provider guidance;
- no automatic production migration on application startup.

Production application startup refuses an injected `MIGRATION_DATABASE_URL`.

## TLS contract

Production runtime requires certificate-backed verification.

Operator supplies:
- `DATABASE_URL` containing exactly `sslmode=verify-full`;
- `DATABASE_CA_CERT` containing the approved provider CA PEM.

Application validates:
1. PostgreSQL protocol.
2. explicit runtime mode.
3. `verify-full`.
4. absence of connection-string SSL certificate/key overrides.
5. CA is parseable and marked as a CA.
6. no private-key material is present.
7. bounded pool/timeouts.

Application passes to `pg`:
- URL with the validated `sslmode` marker removed so it cannot overwrite the explicit SSL object;
- `ssl.ca = DATABASE_CA_CERT`;
- `ssl.rejectUnauthorized = true`;
- `ssl.servername = DATABASE_URL.hostname`.

This preserves both chain validation and hostname verification.

For the shared Supabase transaction pooler, node-postgres callers must also avoid named prepared statements. Gram Bazaar's request-serving DB abstraction uses SQL text + values; the reviewed runtime source contains no named query definition path.

Never set:
- `NODE_TLS_REJECT_UNAUTHORIZED=0`;
- `rejectUnauthorized:false`;
- `sslmode=require` as a substitute for hostname verification;
- `sslmode=disable`;
- client private keys in Git.

## Pooling contract

For `DATABASE_RUNTIME_MODE=serverless`:
- application pool maximum is 1;
- a configured value above 1 is rejected at startup;
- pool is cached once per warm module/global instance;
- timeout values are bounded;
- transaction clients are released in `finally`.

For `persistent`:
- pool size is independently bounded rather than globally forced to 1.

This distinction prevents a serverless safety correction from silently degrading a future persistent worker architecture.

## RLS model

The application is server-authoritative; end users do not receive PostgreSQL credentials.

Existing migrations enable RLS and revoke PUBLIC/anon/auth access. The staging runtime template adds one server capability role and policies only for that role. A role with direct table SELECT but without membership in `gram_bazaar_runtime` remains RLS-filtered.

The template intentionally does not:
- grant BYPASSRLS;
- grant superuser;
- change application table ownership;
- grant schema CREATE;
- create the real LOGIN/password.

Future migrations that add new tables should update/re-run the reviewed operator template after migration rather than relying on permissive default privileges.

## Role bootstrap procedure

On an authorized disposable or real target, an operator would:

1. Verify exact migration ledger/checksums.
2. Run `scripts/staging-runtime-role.sql` using the migration/operator identity.
3. Create an application-specific LOGIN with a protected random password:
   - NOSUPERUSER
   - NOCREATEDB
   - NOCREATEROLE
   - NOBYPASSRLS
4. `GRANT gram_bazaar_runtime TO <runtime-login>;`
5. Verify role attributes and object ownership.
6. Verify required DML.
7. Verify DDL denial.
8. Verify RLS denial for a role lacking the capability membership.
9. Construct the runtime pooler URL using that LOGIN.
10. Store it only in the protected staging secret store.

No such operation has been performed against real Supabase.

## Certificate rotation

When the database provider rotates CA material:
1. obtain the new CA through the approved provider control plane;
2. validate provenance out of band;
3. update protected staging secret material;
4. deploy a new staging revision;
5. run readiness;
6. retire the old CA only after successful verification.

Never fetch a CA dynamically from an untrusted network endpoint during application startup.

## Incident behavior

Configuration errors intentionally use generic messages and must not print:
- DB password;
- URL credentials;
- MFA keys;
- CA private material;
- customer information.

A TLS failure, hostname mismatch, malformed CA or pool misconfiguration must fail closed rather than downgrade encryption.

## External evidence still required

The local synthetic TLS harness proves Node/`pg` behavior, not Supabase's live certificate chain. A future separately authorized staging operation must verify the provider-issued CA and actual pooler hostname without weakening these controls.
