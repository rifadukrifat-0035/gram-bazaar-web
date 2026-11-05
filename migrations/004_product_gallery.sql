-- Additive, repeatable; primary image remains authoritative. Never delete media.
ALTER TABLE products ADD COLUMN IF NOT EXISTS gallery jsonb NOT NULL DEFAULT '[]';
