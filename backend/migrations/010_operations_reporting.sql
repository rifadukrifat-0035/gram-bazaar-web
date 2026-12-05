-- Private cost breakdown snapshots are deliberately separate from public orders.items.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cost_items jsonb;
CREATE INDEX IF NOT EXISTS orders_chronology_seek ON orders(COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC);
CREATE INDEX IF NOT EXISTS orders_customer_phone_seek ON orders((customer->>'phone'),COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC);
CREATE INDEX IF NOT EXISTS orders_user_chronology_seek ON orders(user_id,COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC);
