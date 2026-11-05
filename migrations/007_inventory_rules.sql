-- Additive defaults preserve ordinary existing package behavior and sellable bulk stock.
ALTER TABLE products ADD COLUMN IF NOT EXISTS min_quantity integer NOT NULL DEFAULT 1 CHECK(min_quantity BETWEEN 1 AND 50);
ALTER TABLE products ADD COLUMN IF NOT EXISTS max_quantity integer NOT NULL DEFAULT 50 CHECK(max_quantity BETWEEN 1 AND 50);
ALTER TABLE products ADD COLUMN IF NOT EXISTS quantity_step integer NOT NULL DEFAULT 1 CHECK(quantity_step BETWEEN 1 AND 50);
ALTER TABLE products ADD COLUMN IF NOT EXISTS quarantined integer NOT NULL DEFAULT 0 CHECK(quarantined BETWEEN 0 AND 100000000);
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS reason text;
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS quarantine_delta integer NOT NULL DEFAULT 0;
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS balance_stock integer;
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS balance_quarantined integer;
ALTER TABLE inventory ADD COLUMN IF NOT EXISTS request_hash text;
CREATE INDEX IF NOT EXISTS inventory_product_date ON inventory(product_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS inventory_return_order ON inventory(order_id,product_id,kind);
CREATE INDEX IF NOT EXISTS orders_awaiting_age ON orders(created_at,id) WHERE status='awaiting';
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='products_quantity_rules') THEN
  ALTER TABLE products ADD CONSTRAINT products_quantity_rules CHECK(min_quantity<=max_quantity AND (max_quantity-min_quantity)%quantity_step=0);
 END IF;
END $$;
