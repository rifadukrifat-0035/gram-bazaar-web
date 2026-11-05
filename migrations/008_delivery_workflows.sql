-- Optional product restrictions; no legacy delivery behavior is changed by default.
ALTER TABLE products ADD COLUMN IF NOT EXISTS delivery_rules jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS shipment_events(
 id text PRIMARY KEY, order_id text NOT NULL REFERENCES orders(id), actor text NOT NULL,
 detail jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipment_events_order ON shipment_events(order_id,created_at DESC,id DESC);
ALTER TABLE shipment_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shipment_events FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON shipment_events FROM anon'; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON shipment_events FROM authenticated'; END IF;
END $$;
