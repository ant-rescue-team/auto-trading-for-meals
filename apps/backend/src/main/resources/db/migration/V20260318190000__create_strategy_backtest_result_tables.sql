ALTER TABLE symbols
    DROP COLUMN IF EXISTS sector_minor;

ALTER TABLE strategy_scope_symbols
    RENAME COLUMN sector_minor TO sector;

ALTER TABLE strategy_scope_sector_minors
    RENAME TO strategy_scope_sectors;

ALTER TABLE strategy_scope_sectors
    RENAME COLUMN sector_minor TO sector;

ALTER INDEX IF EXISTS strategy_scope_sector_minors_strategy_idx
    RENAME TO strategy_scope_sectors_strategy_idx;

CREATE TABLE IF NOT EXISTS strategy_backtests (
    id                     BIGSERIAL    PRIMARY KEY,
    public_id              VARCHAR(120) NOT NULL,
    strategy_id            BIGINT       NOT NULL REFERENCES strategy_drafts(id) ON DELETE CASCADE,
    user_id                BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status                 VARCHAR(20)  NOT NULL,
    start_date             DATE         NOT NULL,
    end_date               DATE         NOT NULL,
    capital                BIGINT       NOT NULL,
    fee_rate               DOUBLE PRECISION NOT NULL,
    slippage_rate          DOUBLE PRECISION NOT NULL,
    rebalance_cycle        VARCHAR(20)  NOT NULL,
    max_holdings           INT          NOT NULL,
    daily_avg_return       DOUBLE PRECISION,
    total_return           DOUBLE PRECISION,
    cagr                   DOUBLE PRECISION,
    mdd                    DOUBLE PRECISION,
    principal              BIGINT,
    profit                 BIGINT,
    total_asset            BIGINT,
    requested_at           TIMESTAMPTZ  NOT NULL,
    finished_at            TIMESTAMPTZ,
    strategy_snapshot_json TEXT,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uk_strategy_backtests_public_id UNIQUE (public_id)
);

CREATE INDEX IF NOT EXISTS idx_strategy_backtests_strategy_id
    ON strategy_backtests(strategy_id);

CREATE TABLE IF NOT EXISTS strategy_backtest_stocks (
    id          BIGSERIAL    PRIMARY KEY,
    backtest_id BIGINT       NOT NULL REFERENCES strategy_backtests(id) ON DELETE CASCADE,
    symbol_id   BIGINT,
    code        VARCHAR(12)  NOT NULL,
    name        VARCHAR(120) NOT NULL,
    CONSTRAINT uk_strategy_backtest_stocks_backtest_symbol UNIQUE (backtest_id, symbol_id)
);

CREATE INDEX IF NOT EXISTS idx_strategy_backtest_stocks_backtest_id
    ON strategy_backtest_stocks(backtest_id);

CREATE TABLE IF NOT EXISTS strategy_backtest_returns (
    id          BIGSERIAL         PRIMARY KEY,
    backtest_id BIGINT            NOT NULL REFERENCES strategy_backtests(id) ON DELETE CASCADE,
    trade_date  DATE              NOT NULL,
    asset       BIGINT            NOT NULL,
    rt          DOUBLE PRECISION  NOT NULL,
    period_rt   DOUBLE PRECISION  NOT NULL,
    kospi       DOUBLE PRECISION,
    kosdaq      DOUBLE PRECISION,
    CONSTRAINT uk_strategy_backtest_returns_backtest_date UNIQUE (backtest_id, trade_date)
);

CREATE INDEX IF NOT EXISTS idx_strategy_backtest_returns_backtest_date
    ON strategy_backtest_returns(backtest_id, trade_date);

CREATE TABLE IF NOT EXISTS strategy_backtest_events (
    id          BIGSERIAL        PRIMARY KEY,
    backtest_id BIGINT           NOT NULL REFERENCES strategy_backtests(id) ON DELETE CASCADE,
    event_date  DATE             NOT NULL,
    event_type  VARCHAR(40)      NOT NULL,
    cash        BIGINT           NOT NULL,
    total_asset BIGINT           NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_strategy_backtest_events_backtest_date
    ON strategy_backtest_events(backtest_id, event_date, id);

CREATE TABLE IF NOT EXISTS strategy_backtest_event_positions (
    id             BIGSERIAL         PRIMARY KEY,
    event_id       BIGINT            NOT NULL REFERENCES strategy_backtest_events(id) ON DELETE CASCADE,
    symbol_id      BIGINT            NOT NULL,
    code           VARCHAR(12)       NOT NULL,
    name           VARCHAR(120)      NOT NULL,
    quantity       BIGINT            NOT NULL,
    avg_buy_price  DOUBLE PRECISION  NOT NULL,
    close_price    DOUBLE PRECISION  NOT NULL,
    market_value   BIGINT            NOT NULL,
    weight         DOUBLE PRECISION  NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_strategy_backtest_event_positions_event_id
    ON strategy_backtest_event_positions(event_id, code);

CREATE TABLE IF NOT EXISTS index_candles (
    index_name  VARCHAR(32)      NOT NULL,
    index_code  VARCHAR(8)       NOT NULL,
    ts          TIMESTAMPTZ      NOT NULL,
    open        DOUBLE PRECISION,
    high        DOUBLE PRECISION,
    low         DOUBLE PRECISION,
    close       DOUBLE PRECISION,
    adj_close   DOUBLE PRECISION,
    volume      DOUBLE PRECISION,
    trade_value DOUBLE PRECISION,
    PRIMARY KEY (index_name, ts)
);

CREATE INDEX IF NOT EXISTS idx_index_candles_name_ts
    ON index_candles(index_name, ts);
