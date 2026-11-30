-- migrate:up
CREATE TABLE incidents (
  id SERIAL PRIMARY KEY,
  monitor_id INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  cause TEXT,
  notified_down BOOLEAN NOT NULL DEFAULT FALSE,
  notified_up BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_incidents_monitor_started_at
  ON incidents(monitor_id, started_at DESC);

CREATE UNIQUE INDEX idx_incidents_one_open_per_monitor
  ON incidents(monitor_id)
  WHERE resolved_at IS NULL;

-- migrate:down
DROP TABLE IF EXISTS incidents;