INSERT INTO users (social_id, provider, nickname, is_deleted)
VALUES ('dev-default-user', 'GOOGLE', NULL, false)
ON CONFLICT (social_id) DO NOTHING;

INSERT INTO strategy_backtest_defaults (
    user_id, start_date, end_date, fee, slippage, capital, rebalance_cycle, max_holdings
)
SELECT
    u.id,
    '2025-03',
    '2026-03',
    '0.1%',
    '0.00%',
    '50000000',
    '1개월',
    '10'
FROM users u
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
ON CONFLICT (user_id) DO NOTHING;
