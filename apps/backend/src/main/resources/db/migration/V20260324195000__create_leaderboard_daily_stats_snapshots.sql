CREATE TABLE IF NOT EXISTS leaderboard_daily_stats_snapshots (
    id                   BIGSERIAL     PRIMARY KEY,
    as_of_date           DATE          NOT NULL,
    trading_mode         VARCHAR(10)   NOT NULL,
    participants_count   INT           NOT NULL DEFAULT 0,
    disclosed_count      INT           NOT NULL DEFAULT 0,
    disclosure_rate      NUMERIC(5,2)  NOT NULL DEFAULT 0,
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT lds_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    CONSTRAINT uk_leaderboard_daily_stats UNIQUE (as_of_date, trading_mode)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_daily_stats_mode_date
    ON leaderboard_daily_stats_snapshots(trading_mode, as_of_date DESC);

