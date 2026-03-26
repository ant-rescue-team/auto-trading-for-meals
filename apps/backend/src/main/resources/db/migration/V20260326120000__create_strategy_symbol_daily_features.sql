CREATE TABLE IF NOT EXISTS strategy_symbol_daily_features (
    symbol_id                        BIGINT           NOT NULL REFERENCES symbols(id) ON DELETE CASCADE,
    trade_date                       DATE             NOT NULL,
    window_days                      INTEGER          NOT NULL,
    close_price                      DOUBLE PRECISION,
    listed_days                      INTEGER,
    median_trade_value_non_null      DOUBLE PRECISION,
    median_trade_value_positive      DOUBLE PRECISION,
    recent_min_trade_value_positive  DOUBLE PRECISION,
    created_at                       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at                       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    PRIMARY KEY (symbol_id, trade_date, window_days),
    CONSTRAINT chk_strategy_symbol_daily_features_window_days
        CHECK (window_days > 0),
    CONSTRAINT chk_strategy_symbol_daily_features_listed_days
        CHECK (listed_days IS NULL OR listed_days >= 0)
);

CREATE INDEX IF NOT EXISTS idx_strategy_symbol_daily_features_trade_date_window
    ON strategy_symbol_daily_features(trade_date, window_days);

CREATE INDEX IF NOT EXISTS idx_strategy_symbol_daily_features_symbol_trade_date
    ON strategy_symbol_daily_features(symbol_id, trade_date DESC);
