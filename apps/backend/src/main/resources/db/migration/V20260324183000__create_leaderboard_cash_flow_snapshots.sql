CREATE TABLE IF NOT EXISTS leaderboard_cash_flow_snapshots (
    id                       BIGSERIAL PRIMARY KEY,
    user_id                  BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    trading_mode             VARCHAR(10)   NOT NULL,
    as_of_date               DATE          NOT NULL,
    actual_cash              NUMERIC(24,4) NOT NULL DEFAULT 0,
    expected_cash            NUMERIC(24,4) NOT NULL DEFAULT 0,
    detected_external_flow   NUMERIC(24,4) NOT NULL DEFAULT 0,
    flow_type                VARCHAR(20),
    total_buy_amount         NUMERIC(24,4) NOT NULL DEFAULT 0,
    total_sell_amount        NUMERIC(24,4) NOT NULL DEFAULT 0,
    created_at               TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT lcfs_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    CONSTRAINT lcfs_flow_type_chk CHECK (flow_type IS NULL OR flow_type IN ('DEPOSIT', 'WITHDRAWAL')),
    CONSTRAINT uk_leaderboard_cash_flow_snapshots UNIQUE (user_id, trading_mode, as_of_date)
);

CREATE INDEX IF NOT EXISTS idx_lcfs_date_mode
    ON leaderboard_cash_flow_snapshots(as_of_date, trading_mode);

CREATE INDEX IF NOT EXISTS idx_lcfs_user_mode_date
    ON leaderboard_cash_flow_snapshots(user_id, trading_mode, as_of_date DESC);
