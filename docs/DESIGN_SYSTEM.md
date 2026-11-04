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
| Color | `--color-canvas`, `--color-surface`, `--color-surface-raised`, `--color-ink`, `--color-ink-muted`, `--color-brand`, `--color-brand-strong`, `--color-accent`, `--color-accent-soft`, `--color-border`, `--color-success`, `--color-warning`, `--color-error` |
| Spacing | `--space-1` through `--space-24` |
| Type | `--text-xs` through `--text-display`, `--leading-tight`, `--leading-body`, `--leading-bengali` |
| Shape/elevation | `--radius-sm` through `--radius-lg`, `--shadow-sm`, `--shadow-md` |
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
