-- Preserve published WIP014 checksum and all historical evidence. No backfill or provider calls.
ALTER TABLE courier_bookings ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0 CHECK(revision>=0);
ALTER TABLE courier_bookings ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'legacy' CHECK(mode IN ('legacy','manual','fixture'));
ALTER TABLE courier_bookings ADD COLUMN IF NOT EXISTS history jsonb NOT NULL DEFAULT '[]';
ALTER TABLE courier_bookings ADD COLUMN IF NOT EXISTS lease_token uuid;
ALTER TABLE courier_bookings ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz;
-- Refuse conflicting inherited records instead of silently deleting/demoting them.
DO $$ BEGIN
 IF EXISTS(SELECT order_id FROM courier_bookings WHERE booking_state IN ('booking_requested','processing','confirmed','outcome_unknown','reconciliation_required','manually_recorded','cancel_requested','cancel_failed','cancel_unknown') GROUP BY order_id HAVING count(*)>1) THEN
  RAISE EXCEPTION 'Conflicting active courier records require explicit reconciliation before migration015';
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS courier_booking_one_active ON courier_bookings(order_id)
 WHERE booking_state IN ('booking_requested','processing','confirmed','outcome_unknown','reconciliation_required','manually_recorded','cancel_requested','cancel_failed','cancel_unknown');
CREATE UNIQUE INDEX IF NOT EXISTS courier_booking_identity ON courier_bookings(id,order_id);
CREATE TABLE IF NOT EXISTS courier_booking_commands (
 key uuid PRIMARY KEY, order_id text NOT NULL REFERENCES orders(id), booking_id text NOT NULL,
 actor text NOT NULL, request_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(booking_id,order_id) REFERENCES courier_bookings(id,order_id)
);
ALTER TABLE courier_booking_commands ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON courier_booking_commands FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON courier_booking_commands FROM anon'; END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON courier_booking_commands FROM authenticated'; END IF;
END $$;
