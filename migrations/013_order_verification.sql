-- Additive only. Existing pending parcels must be reviewed; historical dispatches
-- are explicitly legacy, never falsely attributed to an approving member of staff.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending'
  CHECK (review_status IN ('pending','approved','hold','rejected','legacy'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS review_revision integer NOT NULL DEFAULT 0 CHECK (review_revision >= 0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS review_history jsonb NOT NULL DEFAULT '[]';
UPDATE orders SET review_status='legacy'
  WHERE review_revision=0 AND review_status='pending'
  AND status NOT IN ('awaiting','confirmed','packing','ready');
CREATE INDEX IF NOT EXISTS orders_review_date ON orders(review_status,created_at DESC,id DESC)
  WHERE status IN ('awaiting','confirmed','packing','ready');
