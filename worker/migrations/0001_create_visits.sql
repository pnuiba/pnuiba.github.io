CREATE TABLE IF NOT EXISTS visits (
  visitor_id TEXT PRIMARY KEY NOT NULL,
  country TEXT NOT NULL,
  trail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS visits_created_at ON visits (created_at);
CREATE INDEX IF NOT EXISTS visits_last_seen ON visits (last_seen);
