# R5 additive migration and rollback notes

Only disposable local development migrations are authorized in this task.
No migration was run on Supabase or another real business database.

## 006_cart_revision.sql

Adds carts.revision (integer, default 0, not null) and updated_at. Existing JSON
items are not rewritten; legacy cart/address data is retained. ALTER TABLE takes
a schema lock; schedule and measure against a disposable copy before any future
production approval. R5 cart writes lock the user row then the cart row, including
the first insert, and compare expectedRevision. Normal orders keep integer money
and bulk-gram reservations unchanged.

Fresh and repeated migration initialization is tested in disposable PGlite;
PostgreSQL multi-connection validation is scheduled for R5F. Roll back application
code first and retain new columns and cart data. Do not drop/truncate carts or
addresses. Old unversioned clients add/max-merge instead of replacing a newer
cart and should reload the updated client before cart removal/replacement.
