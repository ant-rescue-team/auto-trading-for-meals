ALTER TABLE strategy_backtests
    ADD COLUMN IF NOT EXISTS request_hash VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_strategy_backtests_user_request_hash
    ON strategy_backtests(user_id, request_hash);
