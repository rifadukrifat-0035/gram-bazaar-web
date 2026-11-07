-- R6D: non-destructive privacy review requests; no account data is erased.
CREATE TABLE IF NOT EXISTS privacy_requests (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK(kind IN ('delete_account','correct_data')),
  status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','resolved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS privacy_open_requests_unique
  ON privacy_requests(user_id,kind) WHERE status='requested';
CREATE INDEX IF NOT EXISTS privacy_requests_created_idx
  ON privacy_requests(created_at DESC,id DESC);
REVOKE ALL ON privacy_requests FROM PUBLIC;
ALTER TABLE privacy_requests ENABLE ROW LEVEL SECURITY;
