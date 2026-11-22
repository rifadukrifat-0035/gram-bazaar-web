# Business Data Approval Matrix

Date: 2026-11-22 (Asia/Dhaka)

Statuses are `SOURCE_VERIFIED`, `OWNER_PENDING`, `PROVIDER_VERIFICATION_REQUIRED`, `BLOCKED_EXTERNAL`, and `NOT_APPLICABLE`. Engineering verification does not grant merchant approval.

Do not replace an unknown with a guessed value. Every release-critical item needs a source of truth and an explicit approval record.

| Area | Required fact | Source of truth | Current evidence | Approval status | Gate affected |
| --- | --- | --- | --- | --- | --- |
| Catalogue | Final active product list | Owner inventory/catalogue | Engineering catalogue is demonstrative | OWNER_PENDING | B |
| Jaggery | Sellable variants, pack sizes and measured gross weight for each | Owner / physical measurement | Development variants require confirmation | OWNER_PENDING | B |
| Seasonal produce | Mango and future items, season, sellable packs, price, stock and measured weight | Owner / physical measurement | Keep future items unavailable until evidence is complete | OWNER_PENDING | B |
| Catalogue | Final category mapping | Owner | Existing categories | OWNER_PENDING | B |
| Media | Authentic photos | Owner/original photographer | Demo/illustrative media only in some areas | OWNER_PENDING | B |
| Media | Rights/permission | Owner/licensor | Not established by CI | OWNER_PENDING | B |
| Copy | Bengali descriptions | Owner | Development copy exists | OWNER_PENDING | B |
| Copy | English descriptions | Owner | Development copy exists | OWNER_PENDING | B |
| Pricing | Selling price per product | Owner/accounting | Development values may exist | OWNER_PENDING | B |
| Pricing | Promotion rules | Owner | Not production-approved | OWNER_PENDING | B |
| Inventory | Actual sellable stock | Owner/stock count | Test/dev stock not authoritative | OWNER_PENDING | B |
| Claims | Origin/source claims | Supplier/production records | Not externally verified | OWNER_PENDING | B |
| Claims | Fresh/chemical-free/organic claims | Documentary evidence | Must not be inferred | OWNER_PENDING | B |
| Mustard oil | 5 L package confirmation | Owner/product packaging | Metadata says 5 L draft | OWNER_PENDING | B |
| Mustard oil | Approved selling price | Owner | Draft intention exists; not approval | OWNER_PENDING | B |
| Mustard oil | Production/acquisition cost | Owner/accounting | Unknown | OWNER_PENDING | B |
| Mustard oil | Gross shipping weight | Physical measurement | `shipping_weight_grams=NULL` | OWNER_PENDING | B |
| Mustard oil | Available stock | Physical stock count | Current stock is 0 | OWNER_PENDING | B |
| Mustard oil | Unit-pricing semantics | Owner/business rule | Non-mass pricing fails closed | OWNER_PENDING | B |
| Mustard oil | Liquid-delivery restrictions | Courier/provider + owner | No approved rule | PROVIDER_VERIFICATION_REQUIRED | B/C |
| Mustard oil | Explicit sale authorization | Owner | Draft/non-orderable | OWNER_PENDING | B |
| Delivery | Gross parcel weight per sellable variant | Owner / physical measurement | One gross weight can represent a product with one supported net-weight option. Separate product entries can represent individually weighed packs. | OWNER_PENDING | B |
| Delivery | Home-delivery charges | Courier contract + owner policy | Development config not authoritative | PROVIDER_VERIFICATION_REQUIRED | B/C |
| Delivery | Alternative/hub charges | Courier contract + owner policy | Development config not authoritative | PROVIDER_VERIFICATION_REQUIRED | B/C |
| Delivery | Extra-weight rules | Courier/provider | Not verified for production | PROVIDER_VERIFICATION_REQUIRED | C |
| Delivery | Coverage/exceptions | Courier/provider | Steadfast public site claims nationwide service | PROVIDER_VERIFICATION_REQUIRED | C |
| COD | Collection/settlement procedure | Provider contract/account | Engineering ledger only | PROVIDER_VERIFICATION_REQUIRED | B/C |
| Returns | Failed delivery handling | Provider contract + owner policy | App supports states, not business contract | PROVIDER_VERIFICATION_REQUIRED | B/C |
| Returns | Return charge/policy | Provider contract + owner policy | Must be approved | PROVIDER_VERIFICATION_REQUIRED | B/C |
| Support | Public phone/email | Owner | Not approved | OWNER_PENDING | B |
| Privacy | Privacy notice | Owner/legal review | Draft route exists | OWNER_PENDING | B |
| Terms | Terms | Owner/legal review | Draft route exists | OWNER_PENDING | B |
| Returns policy | Public wording | Owner/legal review | Draft route exists | OWNER_PENDING | B |
| Delivery policy | Public wording | Owner/provider facts | Draft route exists | OWNER_PENDING | B |
| Business identity | Legal/trading identity | Owner | Not verified by engineering | OWNER_PENDING | B |
| Domain | Public domain | Owner | Not authorized | OWNER_PENDING | B/C |
| Infrastructure | Protected synthetic hosting and independent recovery | Authorized provider evidence | See the release packet | BLOCKED_EXTERNAL | C |
| Payments | Online payment activation for this COD-only release | Owner | Outside the release scope | NOT_APPLICABLE | B/C |
| Indexing | Search-engine launch approval | Owner | Current app is noindex/disallow-all | OWNER_PENDING | B/C |

## Mustard-oil release rule

Do not change mustard oil from draft/zero-stock/non-orderable until the owner has approved package, price, cost, measured shipping weight, actual stock, unit-pricing rule, delivery restrictions, product claims and sale authorization.

## Provider facts currently verified from public official information

As of 2026-11-09, Steadfast's public terms state that merchant activation is subject to verification; pricing depends on size, weight and destination; COD carries a stated 1% cash-handling/risk-management charge after delivery charge deduction; liquid/fragile packaging remains the merchant's responsibility; and public coverage materials describe nationwide service. These are public general terms, not proof of Gram Bazaar's merchant account, negotiated rates, API credentials or approval.

Official references:
- https://steadfast.com.bd/terms-and-condition
- https://steadfast.com.bd/coverage
- https://steadfast.com.bd/business

## Blocking issues

Every applicable OWNER_PENDING, PROVIDER_VERIFICATION_REQUIRED or BLOCKED_EXTERNAL row needs its own evidence and approval before GO.

## Safe next action

Owner fills decisions and evidence references; provider-specific commercial facts are verified from the actual merchant account/contract only after explicit authorization.
