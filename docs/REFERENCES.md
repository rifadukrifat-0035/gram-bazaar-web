# Research notes

Checked official documentation during implementation on 2 November 2026. Package versions are pinned by package-lock.json; refer to the lockfile instead of assuming latest versions remain compatible.

- Next.js installation / App Router: https://nextjs.org/docs/app/getting-started/installation
- PostgreSQL row locking / SELECT: https://www.postgresql.org/docs/current/sql-select.html
- PGlite filesystem persistence: https://pglite.dev/docs/filesystems
- PGlite API and transactions: https://pglite.dev/docs/api
- Pathao official merchant-panel integration confirmation: https://help.pathao.com/integrate-pathao-panel-with-website/
- Pathao courier overview: https://www.pathao.com/courier/
- Steadfast official service and API/plugin overview: https://steadfast.com.bd/

Provider existence and integration capability were confirmed, but authenticated merchant API contracts, current merchant pricing, coverage and perishable-food restrictions were not verified. No undocumented endpoint was implemented. Manual courier operation remains the supported workflow.

Artwork under public/ is original vector illustration created for this project, not copied product photography. Google Fonts CSS currently requests DM Sans, Hind Siliguri and Libre Caslon Display; download and preserve the official font license files if self-hosting before launch. System fallbacks keep the site readable when the font request is blocked. The current remote-font request is a third-party request; self-hosting is preferred for a production privacy policy.
