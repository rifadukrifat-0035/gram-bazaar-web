-- Additive cart concurrency metadata; legacy items are preserved verbatim.
ALTER TABLE carts ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
