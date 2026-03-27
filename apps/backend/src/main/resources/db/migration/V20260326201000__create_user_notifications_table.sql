CREATE TABLE IF NOT EXISTS user_notifications (
    id                 BIGSERIAL PRIMARY KEY,
    user_id            BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type  VARCHAR(40) NOT NULL,
    title              VARCHAR(120) NOT NULL,
    message            VARCHAR(255) NOT NULL,
    resource_type      VARCHAR(40),
    resource_id        VARCHAR(120),
    event_key          VARCHAR(180) NOT NULL,
    is_read            BOOLEAN NOT NULL DEFAULT false,
    read_at            TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uk_user_notifications_event_key UNIQUE (event_key)
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
    ON user_notifications(user_id, created_at);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_read_created
    ON user_notifications(user_id, is_read, created_at);
