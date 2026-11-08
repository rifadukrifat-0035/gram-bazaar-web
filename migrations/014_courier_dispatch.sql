-- Additive only. Durable courier dispatch booking lifecycle records and reconciliation.
-- Preserves existing manual shipment records and historical orders.
CREATE TABLE IF NOT EXISTS courier_bookings (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(id),
  provider text NOT NULL DEFAULT 'manual' CHECK (provider IN ('manual', 'steadfast', 'pathao')),
  booking_state text NOT NULL DEFAULT 'not_booked' CHECK (
    booking_state IN (
      'not_booked',
      'booking_requested',
      'processing',
      'confirmed',
      'known_rejected',
      'outcome_unknown',
      'reconciliation_required',
      'manually_recorded',
      'cancel_requested',
      'cancel_confirmed',
      'cancel_failed',
      'cancel_unknown'
    )
  ),
  idempotency_key text NOT NULL UNIQUE,
  request_hash text,
  courier_reference text,
  tracking_code text,
  consignment_id text,
  cod_amount integer NOT NULL DEFAULT 0 CHECK (cod_amount >= 0),
  recipient_snapshot jsonb NOT NULL DEFAULT '{}',
  error_code text,
  error_message text,
  reconciliation_reason text,
  actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS courier_bookings_order ON courier_bookings(order_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS courier_bookings_state ON courier_bookings(booking_state)
  WHERE booking_state IN ('booking_requested', 'processing', 'outcome_unknown', 'reconciliation_required');
CREATE INDEX IF NOT EXISTS courier_bookings_tracking ON courier_bookings(tracking_code)
  WHERE tracking_code IS NOT NULL;

ALTER TABLE courier_bookings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON courier_bookings FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN EXECUTE 'REVOKE ALL ON courier_bookings FROM anon'; END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN EXECUTE 'REVOKE ALL ON courier_bookings FROM authenticated'; END IF;
END $$;
