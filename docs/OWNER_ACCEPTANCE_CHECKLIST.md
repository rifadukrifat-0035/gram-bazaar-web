# Owner Acceptance Checklist

Date: 2026-11-09 (Asia/Dhaka)

## Scope

This checklist moves the verified R7H engineering candidate into owner/business acceptance. It does not authorize deployment, provider activation, production database access, DNS changes, indexing, secret changes or merge to `main`.

Authoritative engineering baseline:
- Branch: `feat/r7h-final-engineering-audit-20261109`
- SHA: `63cbd0f116f4c893bd86bfbcda5aa72a3cf38a5a`
- Exact-HEAD CI: `42575416495`
- Classification: **ENGINEERING RELEASE CANDIDATE VERIFIED**

## How to review the website

Use the existing disposable local owner-preview process from a clean checkout. It creates a fresh temporary PGlite database and synthetic demo accounts only. The loopback URL is local to the machine running it and must not be presented as an externally accessible staging URL.

Suggested owner walkthrough:

| Area | What to review | Evidence already available | Owner outcome |
| --- | --- | --- | --- |
| English homepage | Brand, wording, seasonal presentation, navigation | R7H owner-review artifact | Approve / changes |
| Bengali homepage | Natural wording, labels, category names | R7H owner-review artifact | Approve / changes |
| Product catalogue | Genuine product list, category, visible prices, package units | R7H browser evidence | Approve / changes |
| Product detail | Description accuracy, media provenance, pack-size truth | R7H browser evidence | Approve / changes |
| Add-to-Bag animation | Motion feel, count correctness, reduced-motion fallback | R7G/R7H evidence | Approve / changes |
| Mango/jaggery illustrations | Demo label clarity; no false real-product implication | R7G/R7H evidence | Approve / remove |
| Mobile storefront | Layout, tap targets, Bangla wrapping | Full mobile E2E + artifact | Approve / changes |
| Bag and checkout | Quantity, COD wording, delivery choices | Browser evidence | Approve / changes |
| COD confirmation | Customer-facing wording | Browser evidence | Approve / changes |
| Registration/login | Flow and wording | Browser E2E | Approve / changes |
| Order history/tracking | Privacy, wording, recorded-state expectations | R7D/R7H evidence | Approve / changes |
| Admin products | Editing workflow and business fields | R7H artifact | Approve / changes |
| Admin inventory | Stock controls and reservation semantics | R7H artifact | Approve / changes |
| Order review | Approve/Hold/Resume/Reject workflow | R7B/R7H evidence | Approve / changes |
| Delivery operations | Manual shipment, provider-disabled state, reconciliation | R7C/R7H evidence | Approve / changes |

## Business acceptance questions

The owner must explicitly confirm these before release:

### Product truth
- Final public product list and categories.
- Final English and Bengali descriptions.
- Authentic product photographs and permission to use them.
- Real package size/quantity for every active product.
- Final selling price and any promotion rules.
- Current sellable stock.
- Procurement/production cost where accounting requires it.
- Evidence for origin, quality, freshness, chemical-free, organic or similar claims.

### Mustard oil
Current engineering truth is intentionally conservative: five-litre metadata, draft status, zero stock, unknown shipping weight and non-orderable.

Owner must confirm:
- five-litre package is commercially correct;
- sale price;
- acquisition/production cost;
- measured gross shipping weight including bottle and protective packaging;
- actual stock;
- pricing semantics for litre/package display;
- delivery restrictions for liquid/fragile packaging;
- source/manufacturing claims;
- explicit authorization to sell.

Until all are approved, keep it draft/non-orderable.

### Delivery and commerce
Confirm:
- actual home-delivery rate table;
- hub/alternative delivery rate table;
- extra-weight rules;
- district/remote-area exceptions;
- failed-delivery charge handling;
- return handling;
- cancellation handling;
- COD collection and settlement process;
- chosen courier/provider;
- merchant eligibility/account status;
- customer support phone/email/contact hours.

### Legal/business copy
Approve:
- Privacy notice;
- Terms;
- Refund/returns policy;
- Delivery policy;
- contact information;
- business identity;
- product claims.

## Evidence references

Engineering evidence:
- `docs/R7H_FINAL_ENGINEERING_AUDIT.md`
- `docs/R7_MASTER_REQUIREMENT_MATRIX.md`
- `docs/R7_RELEASE_CANDIDATE_HANDOFF.md`
- `docs/R7H_OWNER_HANDOFF.md`
- Exact-head run: `42575416495`
- Exact-head owner-review artifact: `13655007762`

## Blocking issues

Owner acceptance remains blocked by real business facts and approved media/policy wording. Engineering CI cannot decide them.

## Safe next action

Owner reviews the disposable local preview and fills the approval matrix in `docs/BUSINESS_DATA_APPROVAL_MATRIX.md`. No production configuration should be changed during that review.
