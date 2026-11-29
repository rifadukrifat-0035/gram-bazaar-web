# Gram Bazaar staging TLS recovery · 29 November 2026

Production release remains **NO-GO**. The starting remote commit on
`feat/w03-w05-integrated-source-20261122` was
`c0827a5ea4f749fe565902d86e617eac2f441b05`. Both jobs passed for that commit.
[Baseline GitHub Actions](https://github.com/rifadukrifat-0035/gram-bazaar-web/actions/runs/46217825736)

## Failure and source correction

The owner reported `tls.chain.self_signed` with `ca: invalid`, followed by
readiness stopping at `database.identity`. The old startup check accepted
values based on PEM delimiters. On Node 24.22.1, a delimited payload of
`YWJj` initialized an OpenSSL TLS context, while Node's `X509Certificate`
rejected it. That reproduces the mismatch between the old startup and
diagnostic checks. The deployed value, the actual transaction-pooler
hostname and its peer chain were unavailable for direct comparison.

Startup now parses exactly one X.509 CA certificate and uses its canonical
PEM as the explicit trust anchor. Real newlines, CRLF and escaped newlines
are supported. A malformed, quoted, combined or non-CA value fails startup
at `database.ca` before a PostgreSQL connection. TLS failures compare the
fingerprint of the CA supplied to the pool against the previously observed
Supabase Root 2021 fingerprint. The logs expose a fixed classification and
the match result. The fingerprint check is diagnostic. The client still
requires `sslmode=verify-full` at ingress, enforces hostname verification and
uses TLS 1.2 or later. The isolated TLS check uses these exact runtime
options and verifies success, hostname mismatch and untrusted CA refusal.

## Current staging evidence

Read-only Supabase metadata confirms 16 applied migrations and a digest
matching repository migrations 001–016, 23 RLS-enabled tables, 68 policies,
both settings rows and the expected basic runtime role flags. The Supabase
security advisor returned zero findings. The connector does not establish
the identity of a Netlify Function connection. The Connect dashboard and
Netlify HTTP probes hit the execution environment's tunnel restriction.
No hosted TLS or readiness recovery is asserted.

## Owner action for the existing protected staging site

1. Open **Supabase → gram-bazaar-staging → Connect → Transaction pooler**.
   Confirm the hostname, port 6543 and project suffix privately. In
   **Database → Settings → SSL Configuration**, download the provider CA.
   Verify the fingerprint locally from the file:

   ```sh
   openssl x509 -in prod-ca-2021.crt -noout -fingerprint -sha256 -dates
   ```

   The previously observed Supabase Root 2021 fingerprint was
   `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`.
   If the current provider download differs, verify it with Supabase before
   changing the trust anchor.

2. Using the hostname from Connect and the downloaded CA, verify the
   PostgreSQL TLS handshake without an application password:

   ```sh
   read -r -p 'Transaction pooler hostname: ' pooler_host
   openssl s_client -starttls postgres -connect "${pooler_host}:6543" \
     -servername "${pooler_host}" -verify_hostname "${pooler_host}" \
     -CAfile prod-ca-2021.crt -no-CApath -no-CAstore \
     -verify_return_error -showcerts </dev/null
   ```

   This command targets OpenSSL 3. Expect `Verification: OK` and return code
   0. Record the issuer, SAN match and verify result if it fails. A valid CA
   that cannot verify the real peer chain requires provider confirmation
   before changing trust settings.

3. Open **Netlify → Gram Bazaar → Project configuration → Environment
   variables → DATABASE_CA_CERT**. Select the context used by the existing
   private staging deploy, as shown under **Deploys**. Replace the value with
   the complete text from the verified CA file, including both delimiters,
   with actual newlines and no quotes. Ensure the effective value is
   available to Functions and that there is no conflicting context override.
   Privately compare `DATABASE_URL` to the Connect endpoint and keep the
   staging runtime role, `sslmode=verify-full`, transaction-pooler mode and
   pool max 1. Keep migration and backup URLs out of the runtime.

4. Verify owner-only protection for the staging site and deploy URLs.
   Deploy the CI-verified source and corrected environment once to that
   staging target. In **Logs & Metrics → Functions**, compare the new
   invocation with the previous failure. An authenticated GET of
   `/api/health` should return HTTP 200 with `{"status":"ok"}`, and
   `/api/ready` should return HTTP 200 with `{"ready":true}`. If readiness
   fails, record the first fixed diagnostic category or checkpoint and the
   deploy SHA. Return only those fields, HTTP results, certificate
   fingerprint and chain verification result. Keep database URLs and
   credentials private.

## Remaining release gates

After hosted TLS verifies, confirm the runtime login, migration evidence,
private grant/RLS fingerprint, courier scope, required columns and settings
through the deployed readiness path. The existing disabled delivery settings
should stay disabled until merchant authorization. Commercial catalogue,
prices, stock and authentic photos remain owner decisions, along with
delivery fees, COD, policies and public contacts. Hosted account/MFA,
commerce and protected staging acceptance, provider rollback, real backup
scope and independently verified restore remain separate from the
disposable rehearsals.

[Business approvals](BUSINESS_DATA_APPROVAL_MATRIX.md) ·
[Owner website acceptance](OWNER_ACCEPTANCE_CHECKLIST.md) ·
[Release gates](RELEASE_GO_NO_GO.md)

## Status matrix

| Area | Starting status | Current status | Evidence and remaining action |
| --- | --- | --- | --- |
| TLS/SSL | FAILED | SOURCE-VERIFIED | Malformed PEM rejected at startup. Strict synthetic Node checks passed. Confirm the real pooler chain and Netlify CA. |
| Database identity | FAILED | BLOCKED-EXTERNAL | Runtime-role metadata and disposable role probes passed. Verify the deployed Function session. |
| Migrations | BLOCKED-EXTERNAL | VERIFIED | Staging aggregate digest equals the repository digest for all 16 files. Recheck via the runtime after TLS. |
| RLS and permissions | SOURCE-VERIFIED | SOURCE-VERIFIED | Staging counts, no outbound membership, private evidence view present, and disposable restricted DML passed. Verify the fingerprint as the hosted runtime role. |
| API readiness | FAILED | BLOCKED-EXTERNAL | Built no-DB liveness and readiness refusal passed. Verify both endpoints on protected staging. |
| Catalogue | OWNER-ACTION-REQUIRED | OWNER-ACTION-REQUIRED | Owner-approved products, prices, weights, media rights and stock are required. |
| Authentication and MFA | SOURCE-VERIFIED | SOURCE-VERIFIED | Disposable restricted-role enrollment, sign-in, recovery, revocation and retirement controls passed. Verify hosted session and MFA behavior. |
| Checkout and COD | OWNER-ACTION-REQUIRED | OWNER-ACTION-REQUIRED | Disposable guest checkout, replay, stock and role tests passed. Staging shipping is disabled and unapproved. |
| Admin dashboard | SOURCE-VERIFIED | SOURCE-VERIFIED | Disposable scoped order and inventory tests passed. Owner review and hosted admin/MFA remain open. |
| Courier | BLOCKED-EXTERNAL | SOURCE-VERIFIED | Disposable command isolation, replay, cancellation and reconciliation passed. Provider terms and live approval remain open. |
| Security | SOURCE-VERIFIED | SOURCE-VERIFIED | Production dependency audit and staging security advisor returned zero findings. Hosted protection and runtime checks remain open. |
| Backup and recovery | OWNER-ACTION-REQUIRED | OWNER-ACTION-REQUIRED | Real recovery scope, key custody, encrypted independent copy and restore require owner approval and evidence. |
| Netlify hosting | FAILED | BLOCKED-EXTERNAL | Owner reported the staging deployment serves liveness. Network restrictions blocked an independent probe. Verify deploy protection, runtime and rollback. |
| CI and E2E | VERIFIED | SOURCE-VERIFIED | Both baseline jobs succeeded. The patch requires a separate exact-head run and browser evidence. |
| Final release | BLOCKED-EXTERNAL | BLOCKED-EXTERNAL | Production NO-GO until engineering, owner and provider gates close and the owner gives production GO. |

## Storefront accessibility finding

The bilingual product gallery put its accessible name on a generic
`div`. The targeted Axe scan flagged the label as an incomplete
`aria-prohibited-attr` check. A browser probe identified the gallery itself
as the target and verified that a named group resolved the finding.
The gallery now exposes a named group in both languages, with desktop
and mobile assertions in the existing gallery audit.

The local owner-preview journey also reached the tracking form before its
stored order credentials populated. The submit button now stays disabled
until both credentials are present and remains disabled during a lookup.
The browser test covers the empty, partial, ready and pending states.
