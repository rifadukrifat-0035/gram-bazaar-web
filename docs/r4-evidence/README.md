# R4 rendered browser evidence

These are actual headless Chromium captures of the root application, using its
production build and the existing isolated disposable PGlite test server. They
are not mockups. Before captures use main at
`a181484412be226b3983ef35246fed0730790ff2`; after captures use the final R4
workspace. The mobile project emulates Pixel 7 input; viewport captures use CSS
pixel scale so they can be compared directly. All shown names, orders and private
codes are synthetic disposable fixtures, not real business/customer records.

The automated matrix exercises English and Bengali at 320/360/390/768/1024/1440,
checking headings, page overflow, image framing, 44px header actions, navigation,
actual checkout confirmation focus and reduced motion. It captures all public
routes and admin core views; focused browser tests also capture media/gallery/
CMS editors and customer workflows. This directory contains representative
before/after evidence, not every generated capture. The browser suites regenerate
the full set under `/tmp/gram-r4-${R4_CAPTURE_STAGE}`.

## Captures

- [admin-1440-media.png](admin-1440-media.png)
- [admin-1440-overview.png](admin-1440-overview.png)
- [admin-390-cms.png](admin-390-cms.png)
- [admin-390-gallery.png](admin-390-gallery.png)
- [admin-390-overview.png](admin-390-overview.png)
- [before-bn-390-home.png](before-bn-390-home.png)
- [before-en-1440-home.png](before-en-1440-home.png)
- [bn-1024-top.png](bn-1024-top.png)
- [bn-1440-top.png](bn-1440-top.png)
- [bn-320-top.png](bn-320-top.png)
- [bn-360-top.png](bn-360-top.png)
- [bn-390-checkout.png](bn-390-checkout.png)
- [bn-390-products-patali.png](bn-390-products-patali.png)
- [bn-390-top.png](bn-390-top.png)
- [bn-768-top.png](bn-768-top.png)
- [en-1024-top.png](en-1024-top.png)
- [en-1440-products-patali.png](en-1440-products-patali.png)
- [en-1440-top.png](en-1440-top.png)
- [en-320-confirmation.png](en-320-confirmation.png)
- [en-320-top.png](en-320-top.png)
- [en-360-top.png](en-360-top.png)
- [en-390-drawer.png](en-390-drawer.png)
- [en-390-top.png](en-390-top.png)
- [en-768-top.png](en-768-top.png)

## Resource and accessibility samples

`resources-desktop.json` and `resources-mobile.json` contain actual cold local
Bengali-page ResourceTiming sizes, short navigation layout-shift observations and
running-animation counts. `contrast.json` contains computed semantic-token color
pairs. These are bounded local spot checks; there is no Lighthouse score,
WCAG certification, production performance claim or cross-browser certification.

| Sample | Encoded script bytes | Font bytes | Local navigation sample | Observed layout shift | External font calls | Running animations (reduced) |
| --- | --- | --- | --- | --- | --- | --- |
| desktop (1280px) | 200,233 | 286,432 | 389.4ms | 0.001032 | 0 | 0 |
| mobile (412px) | 200,233 | 286,432 | 409.4ms | 0.000000 | 0 | 0 |

See [the review record](../R4_REVIEW.md) for the two critique/fix passes and the
remaining real-device, assistive-technology and production acceptance work.
