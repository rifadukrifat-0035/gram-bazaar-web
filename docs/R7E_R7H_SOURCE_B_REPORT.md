> Preserved Source B report. Historical local results below are not current reconciliation evidence; Source B had no exact-SHA Actions run at reconciliation start.\n\n# R7E–R7H Engineering Checkpoint

## Delivered

- Root navigation now defaults new visitors to `/en`; Bengali routes and the
  existing language switch remain available.
- SEO `x-default` now points to English, while localized canonical URLs remain
  unchanged.
- Product records now have explicit package metadata separate from shipping
  weight.
- The development catalogue prepares **Pure Mustard Oil / খাঁটি সরিষার তেল**
  as a five-litre, BDT 1,150 draft fixture with zero stock and an unknown
  shipping weight. It is not orderable until the owner verifies sourcing,
  packaging, stock, and courier weight.
- Admin product editing can preserve and edit package value, package unit, and
  verified shipping weight.
- Brand labels no longer imply that the entire business is permanently limited
  to Rajshahi.

## Verification

- `npm test` — 118 passed
- `npm run typecheck` — passed
- `npm run lint` — passed
- `git diff --check` — passed

Browser E2E, production build, GitHub Actions, live courier credentials,
merchant approvals, and deployment were not claimed as verified in this local
checkpoint.

## Release gates still requiring owner-controlled evidence

- Real product photography and approved commercial copy
- Verified mustard-oil shipping weight and stock
- Live courier/provider credentials and staging approval
- Production migration, domain, monitoring, and deployment approval
- Manual accessibility and physical-device review
