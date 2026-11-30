-- migrate:up
CREATE TABLE monitor_checks (
  id BIGSERIAL PRIMARY KEY,
  monitor_id INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  is_up BOOLEAN NOT NULL,
  status_code INTEGER,
  response_time_ms INTEGER,
  error_message TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_monitor_checks_monitor_checked_at
  ON monitor_checks(monitor_id, checked_at DESC);

-- migrate:down
DROP TABLE IF EXISTS monitor_checks;