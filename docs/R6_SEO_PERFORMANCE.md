# R6 localized metadata and measured public bundle delivery

- Catalogue-derived product/category titles and descriptions are localized;
  Bengali description limits use grapheme clusters. No fabricated reviews,
  business guarantees, stock claims or prices are introduced.
- Canonical/alternate links require an explicit valid non-placeholder HTTPS
  SITE_URL and a known public route/resource. Private account/login/checkout/
  tracking/search/wishlist and unknown routes never publish canonical links.
  Query strings and request Host are not metadata inputs. Locale homes use
  /bn and /en without duplicate trailing segments; identifiers are encoded.
- All metadata remains noindex/nofollow and robots disallows crawling. Public
  indexing, business/domain approval, structured-data activation and sitemap
  publication remain blocked. No deployment or indexing flag was activated.
- Per-request React catalogue memoization shares detail metadata/page retrieval;
  nonce-bearing HTML/RSC stays dynamic and private/no-store.
- Administration loads dynamically when rendered, reducing initial public JS.

## Actual local before/after resource evidence

Same retained R4 measurement, clean fixture/browser context, reduced motion,
Bengali home, Chromium desktop and Pixel 7 emulation. In each project initial
encoded script bytes declined **276,757 -> 263,542**, saving **13,215 bytes
(4.8%)**. Seven self-hosted font requests remained seven. Observed local CLS
stayed 0.001031925 on desktop and 0 on mobile. See R6_LOCAL_PERFORMANCE.json.
This is transferred-resource evidence, not a Lighthouse score, production
Core Web Vitals certification or hosting capacity benchmark.

Four named metadata unit cases passed; real localized/private/noindex browser
checks and retained public/admin design flows passed. Real staging proxy/CDN,
load, domain/content approval and human accessibility remain separate gates.
