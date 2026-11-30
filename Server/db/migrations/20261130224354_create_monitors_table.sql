-- migrate:up
CREATE TABLE monitors (
    id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    url TEXT NOT NULL,
    method VARCHAR(10) NOT NULL DEFAULT 'GET',
    interval_seconds INTEGER NOT NULL DEFAULT 60 CHECK (interval_seconds >= 30),
    timeout_ms INTEGER NOT NULL DEFAULT 5000 CHECK (timeout_ms BETWEEN 1000 AND 30000),
    expected_status INTEGER NOT NULL DEFAULT 200,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    current_status VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (current_status IN ('pending', 'up', 'down')),
    consecutive_failures INTEGER NOT NULL DEFAULT 0,
    alert_emails VARCHAR(255),
    last_checked_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
    CREATE INDEX idx_monitor_user_id ON monitors(user_id);
    CREATE INDEX idx_monitor_active_last_checked ON monitors(is_active, last_checked_at);

-- migrate:down
DROP TABLE IF EXISTS monitors;
