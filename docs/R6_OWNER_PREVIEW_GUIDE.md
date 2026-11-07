# Gram Bazaar owner review — private synthetic preview

This guide concerns the current root Next.js application. The old
`hosting-preview/` Vinext/Cloudflare snapshot is a separate implementation and
has not been changed, redeployed or presented as the current R6 website.

## Safe local review

The agent can run `npm run preview:owner` in this workspace. The launcher creates
a new marker-owned temporary directory with a separate PGlite database, a
runtime-source snapshot, approved demo products, a demo owner and a demo customer.
Next dev writes only inside that snapshot. A new private mode-0600
`owner-access.json` contains per-run random demo passwords; credentials are not
committed, printed in logs, embedded in the browser or shared with any provider.
The launcher prints its private file path for the owner. Do not reuse these
credentials or enter real customer information.

The app listens only on `http://127.0.0.1:4182` **inside the task environment**.
That is not an internet preview link and will not address this server from the
owner's separate computer. If the Codex UI exposes Desktop, the owner may open
that viewer and navigate its Chrome to this address; desktop-control tools are
not callable in this executor, so outside-viewer access is not yet verified.
Actual local Chromium captures and workflow evidence will be recorded below.
No alternative tunnel, public bind or unauthenticated port exposure is used.

This launcher refuses production mode, external/inherited database settings,
MFA/provider/application secrets, private development env files and public host
arguments. Only the child receives a clean development profile with approved
proxy/CA trust preserved; task/GitHub/cloud credentials are not forwarded.
Production startup also refuses OWNER_PREVIEW and non-production NODE_ENV in
the production-server phase. Existing production MFA/TLS/origin guards remain.
Stopping the launcher removes only its marker-owned data/snapshot/access file.
Restarting creates a fresh demo; review mutations are intentionally disposable.

The demo notice is bilingual, search indexing stays disabled, source business
phone/email are replaced with synthetic contacts in this database, and there
are no copied real customer/order rows. COD checkout creates test rows only.
Admin still requires the generated demo login. No production MFA credential,
payment, courier, email/SMS or analytics provider is connected.

## Protected hosted preview decision

| Option | Actual compatibility and control assessment | Current decision |
| --- | --- | --- |
| Task-local loopback preview | Current Next architecture, fresh PGlite, zero additional recurring service, no external exposure; task viewer access must be available | Prepared; local rendering/lifecycle acceptance pending |
| Vercel preview | Root Next app is the compatible target; production-server validation still needs a dedicated certificate-verified preview PostgreSQL role and distinct preview MFA secrets. Serverless disk must not host persistent PGlite | No authorized Vercel project/account/credentials or verified protected plan; not deployed |
| Other Node host | Must verify Node 24, approved HTTPS, isolated database/secrets, protected ingress, commercial eligibility, quotas and deletion lifecycle | No authorized protected target; not deployed |
| Existing Cloudflare snapshot | Different Vinext/D1/auth adapter, stale relative to root R6; not a drop-in deployment of this source | Excluded; do not alter it to manufacture a root preview |

Do not assume Vercel Hobby permits a commercial store preview or includes
password protection/advanced access controls. Current plan/terms/protection
entitlements have not been verified through the restricted network. Verify
the official [Hobby plan](https://vercel.com/docs/plans/hobby),
[fair-use guidelines](https://vercel.com/docs/limits/fair-use-guidelines),
[deployment protection](https://vercel.com/docs/deployment-protection) and
[pricing](https://vercel.com/pricing) with the owner before selecting a plan.
These are review references, not claims of successfully fetched current terms.
No signup, billing, DNS change, provider provisioning or public deployment occurred.

For an external preview the owner must connect a suitable provider through its
secure integration, approve the exact preview-only project/domain/plan and
verify protected access before enabling traffic. Provision an isolated synthetic
database/application role and distinct preview MFA secrets through approved
secret storage, then authorize only that non-production target. Never substitute
production Supabase or disable TLS/MFA/origin checks to make a preview deploy.
The agent can deploy only after those prerequisites are actually available.

## Design-review checklist

- Homepage: brand, warm cream/forest-green palette, spacing, image proportions,
  seasonality, motion and visual hierarchy; demonstration labels must stay clear.
- Catalogue/product: search/filter/empty results, package weights, stock text,
  gallery switching, captions and missing/loading image feedback.
- Bengali/English: font clarity, line wrapping, complete copy, language switching
  and content that still needs verified merchant wording.
- Mobile/desktop: navigation, touch targets, overflow, keyboard focus, drawers,
  reduced motion and legibility at 320/360/390/768/1024/1440px.
- Bag/checkout: quantity/removal, shipping totals, synthetic home/hub COD order,
  validation errors and visible confirmation. No real address or phone.
- Account: demo login or synthetic registration, saved addresses, order history,
  private tracking/export and non-destructive privacy request.
- Admin: generated owner login, product/media/stock controls, test order states,
  manual delivery/COD records, truthful finance and notification-disabled states.
- Missing business content: final product photos, sourcing/storage/packaging,
  verified prices/stock/delivery zones/hubs, support contacts and approved policies.

Record corrections with page/language/viewport, observed behavior and desired
change. This is design review, not public launch or production sign-off.
