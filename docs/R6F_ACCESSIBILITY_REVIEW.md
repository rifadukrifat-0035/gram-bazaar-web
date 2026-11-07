# R6F — Keyboard, Responsive and Accessibility Audit (Partial)

**Status: PARTIAL.** This is an automated browser check plus source review,
not independent WCAG 2.2 AA certification.

## Browser acceptance in isolated E2E

`tests/e2e/r6-accessibility.spec.ts` exercises, separately in English and
Bengali: skip-link keyboard activation and focus transfer to main content;
native shopping-bag modal accessible name, initial focus, Escape close and
restored opener focus; small-viewport menu expanded state, focused first
link, Escape close and keyboard focus restoration; no horizontal viewport
overflow. CI runs both desktop/mobile projects with a fresh PGlite fixture.

The original R4 viewport matrix already covers 320/360/390/768/1024/1440px,
Bengali/English routes, key modal/desktop+mobile layouts and reduced motion.
Six deliberately skipped width/project combinations are still executed in
their intended *other* project (three per side).

## Remaining manual and independent review gates

- Screen-reader testing (NVDA, VoiceOver and TalkBack) has **not** occurred.
- WCAG color-contrast measurements and non-text contrast, all touch target
  sizes, focus visibility and scroll/zoom reflow need a measured audit.
- All staff MFA forms, account privacy export/review, checkout error states,
  invoice print, media gallery and complex forms require human-assisted
  keyboard/screen-reader navigation checks.
- Automated checks cannot verify the subjective comprehension of bilingual
  labels or accessibility of third-party support tooling. No WCAG certification.
- Preserve reduced-motion behavior and responsive editorial design.

**Run result:** record the CI conclusion/commit in `docs/R6_PROGRESS.md` once
this test lands and completes; this source document is not passing evidence.

## Measured automated continuation

Added pinned `@axe-core/playwright` 4.14.0 (Deque, MPL-2.0, Node >=22.12;
compatible with existing Node 24/Playwright). It runs WCAG 2 A/AA, 2.1 AA and
2.2 AA tags without excluded elements or disabled rules. Public Bengali/English
home, catalogue, product, bag, checkout, account and admin login were scanned
in desktop and Pixel 7 Chromium emulation. Dedicated MFA scans cover enrollment
and the real authenticated workspace with sessions/owner safeguards expanded.

Actual findings fixed using the existing palette: light story caption on cream,
legacy muted story copy on dark green, sidebar session text, and dashboard
metric labels. Owner review summary has a 44px keyboard/touch area. Existing
responsive layout, native modal/keyboard and reduced-motion behavior retained.

16 combined public/design/SEO browser cases passed; final authenticated MFA
accessibility flow passed (1 case, 7.2s). The public scans contain no violations
in the configured tags; incomplete-rule IDs are retained in per-route test
attachments for human follow-up. This does not certify every WCAG criterion,
assistive technology, physical mobile hardware or Firefox/WebKit behavior.
