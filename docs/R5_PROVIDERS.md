# R5 provider and geography capability record

## Verification boundary — 2026-11-05

The pre-existing official references were checked again:

- https://help.pathao.com/integrate-pathao-panel-with-website/
- https://steadfast.com.bd/

Both attempts failed at the configured proxy CONNECT boundary with 403 before
provider content could be retrieved. No network policy, TLS setting, credential
binding or proxy was changed. Current merchant endpoints, payloads, signing,
pricing, coverage, perishability rules and cancellation/COD contracts are **not
verified**. Historical provider existence/integration references do not establish
a current merchant API contract.

## Capabilities in this application

| Capability | Manual workflow | Steadfast / Pathao live adapters |
| --- | --- | --- |
| Record an externally arranged booking | Implemented, authorized staff, audited | Same manual record may name the courier; this does not activate its API |
| Authenticated automatic booking | Disabled | Disabled; no verified contract/credentials/activation |
| Tracking reference and recorded status | Implemented as manual information | Live polling disabled; no provider-confirmed status claim |
| Shipment history | Private durable events; recent 50 shown | No provider webhook events claimed |
| Webhook authentication/replay handling | No live endpoint exposed | Blocked pending verified signing specifications |
| Cancellation | Explicit existing order transition only | Provider cancellation disabled/unverified |
| COD collection/settlement | Separate existing owner/admin payment transitions | Automated provider reconciliation disabled/unverified |
| Actual courier cost | Explicit verification checkbox; private merchant data | Not a provider quotation; never substituted for customer shipping charges |

`lib/couriers.ts` supplies typed capability metadata and CourierAdapter boundaries.
Every automated book/track call throws a disabled error; no provider I/O or
shipment booking is performed. These are prepared disabled boundaries, not fully
implemented merchant API integrations awaiting only a password. No secrets are
requested or stored by R5.

## Address and merchant delivery rules

The existing eight-division form and manual district/upazila entry remain usable.
A current authoritative/licensed maintained district/upazila dataset was not
verified, so no invented or incomplete dependent dataset blocks checkout.

Merchant zones use explicit exact case-normalized district aliases; enter both
Bengali and English forms where required. Unlisted destinations use legacy
Rajshahi/outside-local rates unless the merchant explicitly disables them. Zone
rate/weight limits and per-product destination/method/weight restrictions are
validated by the same server/browser calculation. They describe merchant policy,
not provider-verified coverage or delivery-time promises. Product courier
compatibility is snapshotted at checkout and enforced for manual assignment.

Live provider activation, reliable geography sourcing/maintenance, production
webhook permissions, recovery and real operational credentials require separate
R6 verification and owner authorization. Online payments and real email/SMS
remain disabled throughout this task.
