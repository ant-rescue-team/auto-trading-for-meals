ALTER TABLE strategy_backtest_events
    ADD COLUMN IF NOT EXISTS trigger_code VARCHAR(12),
    ADD COLUMN IF NOT EXISTS trigger_name VARCHAR(120);
