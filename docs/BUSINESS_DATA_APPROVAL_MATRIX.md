# Business Data Approval Matrix

Date: 2026-11-09 (Asia/Dhaka)

Status values: `OPEN`, `EVIDENCE NEEDED`, `OWNER APPROVED`, `PROVIDER VERIFIED`, `NOT APPLICABLE`.

Do not replace an unknown with a guessed value. Every release-critical item needs a source of truth and an explicit approval record.

| Area | Required fact | Source of truth | Current evidence | Approval status | Gate affected |
| --- | --- | --- | --- | --- | --- |
| Catalogue | Final active product list | Owner inventory/catalogue | Engineering catalogue is demonstrative | OPEN | B |
| Catalogue | Final category mapping | Owner | Existing categories | OPEN | B |
| Media | Authentic photos | Owner/original photographer | Demo/illustrative media only in some areas | EVIDENCE NEEDED | B |
| Media | Rights/permission | Owner/licensor | Not established by CI | EVIDENCE NEEDED | B |
| Copy | Bengali descriptions | Owner | Development copy exists | OPEN | B |
| Copy | English descriptions | Owner | Development copy exists | OPEN | B |
| Pricing | Selling price per product | Owner/accounting | Development values may exist | OPEN | B |
| Pricing | Promotion rules | Owner | Not production-approved | OPEN | B |
| Inventory | Actual sellable stock | Owner/stock count | Test/dev stock not authoritative | OPEN | B |
| Claims | Origin/source claims | Supplier/production records | Not externally verified | EVIDENCE NEEDED | B |
| Claims | Fresh/chemical-free/organic claims | Documentary evidence | Must not be inferred | EVIDENCE NEEDED | B |
| Mustard oil | 5 L package confirmation | Owner/product packaging | Metadata says 5 L draft | OPEN | B |
| Mustard oil | Approved selling price | Owner | Draft intention exists; not approval | OPEN | B |
| Mustard oil | Production/acquisition cost | Owner/accounting | Unknown | OPEN | B |
| Mustard oil | Gross shipping weight | Physical measurement | `shipping_weight_grams=NULL` | EVIDENCE NEEDED | B |
| Mustard oil | Available stock | Physical stock count | Current stock is 0 | OPEN | B |
| Mustard oil | Unit-pricing semantics | Owner/business rule | Non-mass pricing fails closed | OPEN | B |
| Mustard oil | Liquid-delivery restrictions | Courier/provider + owner | No approved rule | PROVIDER VERIFIED required | B/C |
| Mustard oil | Explicit sale authorization | Owner | Draft/non-orderable | OPEN | B |
| Delivery | Home-delivery charges | Courier contract + owner policy | Development config not authoritative | PROVIDER VERIFIED required | B/C |
| Delivery | Alternative/hub charges | Courier contract + owner policy | Development config not authoritative | PROVIDER VERIFIED required | B/C |
| Delivery | Extra-weight rules | Courier/provider | Not verified for production | PROVIDER VERIFIED required | C |
| Delivery | Coverage/exceptions | Courier/provider | Steadfast public site claims nationwide service | PROVIDER VERIFIED required for merchant terms | C |
| COD | Collection/settlement procedure | Provider contract/account | Engineering ledger only | PROVIDER VERIFIED required | B/C |
| Returns | Failed delivery handling | Provider contract + owner policy | App supports states, not business contract | OPEN | B/C |
| Returns | Return charge/policy | Provider contract + owner policy | Must be approved | OPEN | B/C |
| Support | Public phone/email | Owner | Not approved | OPEN | B |
| Privacy | Privacy notice | Owner/legal review | Draft route exists | OPEN | B |
| Terms | Terms | Owner/legal review | Draft route exists | OPEN | B |
| Returns policy | Public wording | Owner/legal review | Draft route exists | OPEN | B |
| Delivery policy | Public wording | Owner/provider facts | Draft route exists | OPEN | B |
| Business identity | Legal/trading identity | Owner | Not verified by engineering | OPEN | B |
| Domain | Public domain | Owner | Not authorized | OPEN | B/C |
| Indexing | Search-engine launch approval | Owner | Current app is noindex/disallow-all | OPEN | B/C |

## Mustard-oil release rule

Do not change mustard oil from draft/zero-stock/non-orderable until the owner has approved package, price, cost, measured shipping weight, actual stock, unit-pricing rule, delivery restrictions, product claims and sale authorization.

## Provider facts currently verified from public official information

As of 2026-11-09, Steadfast's public terms state that merchant activation is subject to verification; pricing depends on size, weight and destination; COD carries a stated 1% cash-handling/risk-management charge after delivery charge deduction; liquid/fragile packaging remains the merchant's responsibility; and public coverage materials describe nationwide service. These are public general terms, not proof of Gram Bazaar's merchant account, negotiated rates, API credentials or approval.

Official references:
- https://steadfast.com.bd/terms-and-condition
- https://steadfast.com.bd/coverage
- https://steadfast.com.bd/business

## Blocking issues

Any row still OPEN/EVIDENCE NEEDED/PROVIDER VERIFIED prevents a production GO when that fact affects customer charges, legality, fulfilment or public claims.

## Safe next action

Owner fills decisions and evidence references; provider-specific commercial facts are verified from the actual merchant account/contract only after explicit authorization.
