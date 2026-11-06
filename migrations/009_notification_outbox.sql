ALTER TABLE orders ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'bn' CHECK(locale IN ('bn','en'));
CREATE TABLE IF NOT EXISTS notification_outbox(
 id text PRIMARY KEY, event_key text NOT NULL, kind text NOT NULL,
 order_id text REFERENCES orders(id), product_id text REFERENCES products(id),
 channel text NOT NULL CHECK(channel IN ('internal','email','sms')),
 locale text NOT NULL DEFAULT 'bn' CHECK(locale IN ('bn','en')),
 status text NOT NULL CHECK(status IN ('recorded','disabled','pending','processing','retry','confirmed','failed','unknown')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 next_attempt_at timestamptz NOT NULL DEFAULT now(), lease_token text, lease_until timestamptz,
 failure_category text, external_id text,
 acknowledged_at timestamptz, acknowledged_by text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(event_key,channel)
);
CREATE INDEX IF NOT EXISTS outbox_pending ON notification_outbox(next_attempt_at,created_at,id) WHERE status IN ('pending','retry');
CREATE INDEX IF NOT EXISTS outbox_chronology ON notification_outbox(created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS outbox_order ON notification_outbox(order_id);
ALTER TABLE notification_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON notification_outbox FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON notification_outbox FROM anon'; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON notification_outbox FROM authenticated'; END IF;
END $$;
