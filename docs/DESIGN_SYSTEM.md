# Gram Bazaar design system foundation

Phase 2C.1 establishes the reusable visual foundation for the approved
Rajshahi Harvest Editorial direction. It does not redesign the homepage,
catalogue, cart, checkout, or administration workflows.

## Design decisions

The foundation uses a warm editorial canvas, deep botanical green, jaggery
brown, and a restrained amber accent. The accent was darkened from the
prototype's decorative amber so text and interactive labels remain readable on
the warm canvas. The current palette is an implementation decision for this
phase, not a claim about permanent brand approval.

The existing custom CSS architecture remains in place. No component library,
animation library, font service, or new runtime dependency was added.

## Semantic tokens

Tokens are defined in [`app/globals.css`](../app/globals.css).

| Group | Tokens |
| --- | --- |
| Color | `--color-canvas`, `--color-surface`, `--color-surface-raised`, `--color-ink`, `--color-ink-muted`, `--color-brand`, `--color-brand-strong`, `--color-accent`, `--color-accent-soft`, `--color-border`, `--color-success`, `--color-warning`, `--color-error`, `--color-product-ground`, `--color-product-badge` |
| Spacing | `--space-1` through `--space-24` |
| Type | `--text-xs` through `--text-display`, `--leading-tight`, `--leading-body`, `--leading-bengali` |
| Shape/elevation | `--radius-sm` through `--radius-lg`, `--shadow-sm`, `--shadow-md` |
| Product presentation | `--product-media-ratio`, `--product-media-radius`, `--product-content-gap` |
| Layout | `--content-wide`, `--content-default`, `--content-narrow` |
| Motion | `--motion-fast`, `--motion-standard`, `--motion-panel`, `--ease-standard`, `--ease-emphasis` |

Legacy aliases (`--green`, `--deep`, `--cream`, `--paper`, `--ink`,
`--muted`, `--line`, and `--amber`) remain available so existing storefront
and admin selectors continue to work during incremental migration.

## Typography

- Bengali UI and headings use Hind Siliguri first, with DM Sans as the
  fallback for mixed content.
- English headings retain Libre Caslon Display where the existing interface
  uses the editorial heading style.
- Body text uses DM Sans with Hind Siliguri fallback.
- Bengali body copy uses a larger line-height to reduce glyph collision and
  clipping risk.
- Headings use a responsive `clamp()` scale instead of a fixed desktop size.
- Prices and dashboard metrics use tabular numeric alignment where applicable.
- Existing Google Fonts loading is retained for compatibility in this phase.
  Self-hosting remains a production privacy/performance consideration and
  should be handled separately from the foundation work.

## Spacing and responsive rules

Use the spacing tokens for new work rather than introducing one-off values.
Preserve the existing content widths and breakpoints unless a component
requires a documented change. Customer-facing controls should target at least
44px touch height; existing quantity controls and text buttons now meet that
baseline.

Mobile layouts must be tested at 320px, 360px, and 390px, then at tablet and
desktop widths. Bengali strings must be tested as real content, not only with
English placeholders.

## Product presentation

Concept A's natural-food mood is preserved through a neutral product ground,
stable image framing, restrained editorial badges, and a small image emphasis
on hover. Product media uses `--product-media-ratio` so future photography can
be introduced without changing card structure or causing layout shift.

Product cards should keep this hierarchy:

1. Product image and accurate alt text.
2. Availability state, expressed with text and not color alone.
3. Bengali or English product name.
4. Price per configured unit with tabular numeric alignment.
5. Package-weight selector with a minimum 44px touch height.
6. Add-to-bag action with a clear disabled/unavailable label.

Use real product photography with natural light, visible texture, and useful
scale when it becomes available. Do not apply a generic filter, crop away
important packaging, or represent demo imagery as merchandise photography.
Keep editorial spacing generous enough to preserve appetite appeal while
retaining the price and purchase action in the card's first view.

## Motion and accessibility

Motion is limited to feedback and orientation: button state changes, card
feedback, image zoom, drawers, and loading presentation. Use the motion tokens
and avoid adding motion that delays access to content.

All interactive controls must retain visible `:focus-visible` styling. Disabled
controls must remain understandable and must not rely on color alone. Status
states require text or an accessible label in addition to color.

The existing reduced-motion rule disables nonessential animation and
transitions. New components must preserve this behavior and must not hide
content behind animation.

## Compatibility with existing components

The foundation intentionally preserves existing class names used by
`Storefront.tsx`, `Product.tsx`, `Checkout.tsx`, `Account.tsx`, `Tracking.tsx`,
and `Admin.tsx`. It does not change API calls, route behavior, authentication,
COD checkout, inventory reservations, analytics contracts, or database
boundaries.

## Future UI rules

1. Prefer semantic tokens over hard-coded colors, spacing, and timing.
2. Keep Bengali and English content structurally equivalent.
3. Use native semantics before adding ARIA.
4. Make keyboard focus, touch targets, loading, empty, error, and success
   states part of the component contract.
5. Keep commerce decisions in existing domain/services; visual components must
   not calculate authoritative prices or inventory.
6. Prefer CSS motion and browser primitives over new dependencies.
7. Preserve the current legacy aliases until all consuming selectors have been
   intentionally migrated.
8. Treat product imagery as a primary content surface: preserve aspect ratio,
   provide meaningful alt text, and keep availability and package information
   adjacent to the purchase action.

## R4 editorial layer

app/editorial.css is the incremental root-app presentation layer; existing
selectors and token aliases remain compatibility foundations. Warm paper grain,
botanical ink, amber focus, responsive gutters and a restrained surface hierarchy
replace flat defaults. Bengali display text uses natural letter spacing and
1.42 line height. EditorialMotion uses one-shot IntersectionObserver/WAAPI
enhancement with visible baseline content; no JS or reduced motion hides content.
No animation dependency or continuous scroll handler was added.

### R4 implemented identity and interaction contracts

Rajshahi Harvest Editorial uses warm ivory (#f8f4e9), botanical forest
(#183a2b), jaggery brown (#845023), restrained gold borders, paper grain and
original palm/orchard SVG linework. The ornament is decorative, not merchandise
photography. Light pantry/editorial surfaces alternate with dark trust/story
sections. Hero, collections, featured index and footer use distinct compositions.
Owner-controlled CMS and product image references remain authoritative; demo,
uploaded and unknown content provenance labels remain truthful.

`app/fonts.css` self-hosts unmodified Fontsource 5.3.0 WOFF2 subsets of DM Sans
400/500/600, Hind Siliguri Bengali 400/500/600 and Libre Caslon Display 400.
The seven files total 286,432 bytes; original SIL OFL 1.1 licenses and provenance
are in `public/fonts/`. Fonts use swap and on-demand loading, with no runtime
Google Fonts request. Bengali ranges preserve Latin fallback in mixed content.
No runtime dependencies or lockfiles changed.

The primary breakpoints are 1100px (collapsed storefront navigation), 768px
(stacked editorial/product layout and horizontal admin navigation), 600px
(single-column checkout and narrow drawer), and 360px (single product-card
column and compact wordmark). Header actions and wishlist controls retain 44px
minimum targets. Gallery images keep stable frames; mobile hero frames size to
content, including captions. Dense admin tables scroll inside their surfaces.

`EditorialImage` adds localized failure feedback and deliberate eager/lazy image
loading. `AccessibleDrawer` uses native dialog modal inertness, explicit Tab and
Shift+Tab wrapping, Escape, focus return and scroll restoration. Confirmation
focus moves to the new heading after a real order response. Motion uses one-shot
480ms reveals, short hover/focus transitions, gallery zoom, menu/drawer entrance,
160ms drawer exit, finite skeleton and cart-feedback animations. Reduced motion
cancels reveals and disables CSS motion. Content is visible without animation.

See [R4_REVIEW.md](R4_REVIEW.md) and [r4-evidence](r4-evidence/README.md) for
actual browser evidence, review corrections and the limits of acceptance.
