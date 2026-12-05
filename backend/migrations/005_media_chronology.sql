-- Null legacy dates sort last. The identical expression is used for keyset seeks.
-- Additive/repeatable; no upload timestamp or image data is rewritten.
CREATE INDEX IF NOT EXISTS media_created_id_idx
  ON media ((COALESCE(created_at, '-infinity'::timestamptz)) DESC, id DESC);
