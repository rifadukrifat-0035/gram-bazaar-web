# Source handoff — 2026-11-03

The root directory is the editable Next.js application. Follow the root README to install, initialize the demo database, create an owner, and run it. Existing SQL migration files are retained, including customer carts, preferences, customer notes and review moderation.

`hosting-preview/` is the independent source snapshot of the private hosted preview, using Vinext and Cloudflare D1. Run its package commands from that directory. Its dependency lockfile, D1 schema/migrations, hosting configuration and deployment scripts are preserved. Some features in the root application have not yet been ported to this older hosted snapshot. Do not assume feature parity or share database files between the implementations.

Private demo: https://gram-bazaar-rajshahi-demo.foxymole1.chatgpt.site

Previously verified hosted requests: catalogue and bilingual page responses, guest COD creation, identical retry returning the same order, tracking with correct token, rejection of wrong token, and denial of unauthenticated admin access. Full hosted browser checkout and owner sign-in remain unverified here. Chromium-based local browser tests were blocked before navigation by an environment socket permission error. Production PostgreSQL integration remains untested.

No passwords, access tokens, environment secret files, customer/order databases, installed dependencies, compiled outputs, browser state or local runtime caches are included. Install from the committed lockfiles. Source images and supplied requirements are included. Existing older progress documents describe earlier checkpoints; this handoff and the root README describe repository layout at upload time.

This GitHub upload archives source; it does not change the live demo or enable automatic deployments. The existing public gram-bazaar repository is unchanged.
