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

INSERT INTO strategy_drafts (
    user_id, client_id, name, description, status, target_mode, backtest_state, ui_mode,
    is_completed, has_completed_once, editing_section, saved_strategy_id, display_order
)
SELECT
    u.id,
    'strategy-root',
    '추세 기본형',
    'Universe: KOSPI · Rebalance: 1개월 · Max holdings: 10',
    'ready',
    'universe',
    'done',
    'preset',
    true,
    true,
    NULL,
    NULL,
    1
FROM users u
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
ON CONFLICT (user_id, client_id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    status = EXCLUDED.status,
    target_mode = EXCLUDED.target_mode,
    backtest_state = EXCLUDED.backtest_state,
    ui_mode = EXCLUDED.ui_mode,
    is_completed = EXCLUDED.is_completed,
    has_completed_once = EXCLUDED.has_completed_once,
    editing_section = EXCLUDED.editing_section,
    saved_strategy_id = EXCLUDED.saved_strategy_id,
    display_order = EXCLUDED.display_order,
    updated_at = now();

INSERT INTO strategy_drafts (
    user_id, client_id, name, description, status, target_mode, backtest_state, ui_mode,
    is_completed, has_completed_once, editing_section, saved_strategy_id, display_order
)
SELECT
    u.id,
    'strategy-2',
    '모멘텀 실험형',
    '유니버스(KOSPI, KOSDAQ) 테스트 중',
    'draft',
    'universe',
    'none',
    'custom',
    false,
    false,
    'risk',
    NULL,
    2
FROM users u
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
ON CONFLICT (user_id, client_id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    status = EXCLUDED.status,
    target_mode = EXCLUDED.target_mode,
    backtest_state = EXCLUDED.backtest_state,
    ui_mode = EXCLUDED.ui_mode,
    is_completed = EXCLUDED.is_completed,
    has_completed_once = EXCLUDED.has_completed_once,
    editing_section = EXCLUDED.editing_section,
    saved_strategy_id = EXCLUDED.saved_strategy_id,
    display_order = EXCLUDED.display_order,
    updated_at = now();

INSERT INTO strategy_scope_markets (strategy_draft_id, market)
SELECT sd.id, v.market
FROM strategy_drafts sd
JOIN users u ON u.id = sd.user_id
JOIN (VALUES
    ('strategy-root', 'KOSPI'),
    ('strategy-2', 'KOSPI'),
    ('strategy-2', 'KOSDAQ')
) AS v(client_id, market)
  ON v.client_id = sd.client_id
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
ON CONFLICT (strategy_draft_id, market) DO NOTHING;

INSERT INTO strategy_scope_sector_majors (strategy_draft_id, sector_major)
SELECT sd.id, 'IT'
FROM strategy_drafts sd
JOIN users u ON u.id = sd.user_id
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
  AND sd.client_id = 'strategy-root'
ON CONFLICT (strategy_draft_id, sector_major) DO NOTHING;

INSERT INTO strategy_scope_sector_minors (strategy_draft_id, sector_major, sector_minor)
SELECT sd.id, v.sector_major, v.sector_minor
FROM strategy_drafts sd
JOIN users u ON u.id = sd.user_id
JOIN (VALUES
    ('IT', '반도체'),
    ('IT', '전자결제')
) AS v(sector_major, sector_minor) ON true
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
  AND sd.client_id = 'strategy-root'
ON CONFLICT (strategy_draft_id, sector_major, sector_minor) DO NOTHING;

INSERT INTO strategy_rules (strategy_draft_id, section, rule_order, template_code, expression, enabled)
SELECT sd.id, v.section, v.rule_order, v.template_code, v.expression, v.enabled
FROM strategy_drafts sd
JOIN users u ON u.id = sd.user_id
JOIN (VALUES
    ('strategy-root', 'ranking', 1, 'PRICE_OVER_MA', '종가 > MA60', true),
    ('strategy-root', 'execution', 1, 'MAX_WEIGHT', '최대보유비중 = 0.10', true),
    ('strategy-root', 'exit', 1, 'ATR_STOP', '손절폭 = 2 * ATR14', true),
    ('strategy-2', 'entry', 1, 'AVG_TRADE_VALUE_MIN', '20일평균거래대금 >= 2000000000', true),
    ('strategy-2', 'ranking', 1, 'MOMENTUM_SCORE_MIN', '모멘텀점수 >= 70', true)
) AS v(client_id, section, rule_order, template_code, expression, enabled)
  ON v.client_id = sd.client_id
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
  AND NOT EXISTS (
      SELECT 1
      FROM strategy_rules existing
      WHERE existing.strategy_draft_id = sd.id
        AND existing.section = v.section
        AND existing.rule_order = v.rule_order
        AND COALESCE(existing.template_code, '') = COALESCE(v.template_code, '')
  );

INSERT INTO strategy_rule_params (strategy_rule_id, param_order, param_key, param_type, param_value, unit)
SELECT sr.id, v.param_order, v.param_key, v.param_type, v.param_value, v.unit
FROM strategy_rules sr
JOIN strategy_drafts sd ON sd.id = sr.strategy_draft_id
JOIN users u ON u.id = sd.user_id
JOIN (VALUES
    ('strategy-root', 'ranking', 1, 'PRICE_OVER_MA', 1, 'ma_period', 'number', '60', NULL),
    ('strategy-root', 'execution', 1, 'MAX_WEIGHT', 1, 'max_weight', 'number', '0.1', NULL),
    ('strategy-root', 'exit', 1, 'ATR_STOP', 1, 'atr_multiplier', 'number', '2', NULL),
    ('strategy-root', 'exit', 1, 'ATR_STOP', 2, 'atr_period', 'number', '14', NULL),
    ('strategy-2', 'entry', 1, 'AVG_TRADE_VALUE_MIN', 1, 'avg_days', 'number', '20', NULL),
    ('strategy-2', 'entry', 1, 'AVG_TRADE_VALUE_MIN', 2, 'min_trade_value', 'number', '2000000000', NULL),
    ('strategy-2', 'ranking', 1, 'MOMENTUM_SCORE_MIN', 1, 'min_score', 'number', '70', NULL)
) AS v(client_id, section, rule_order, template_code, param_order, param_key, param_type, param_value, unit)
  ON v.client_id = sd.client_id
 AND v.section = sr.section
 AND v.rule_order = sr.rule_order
 AND COALESCE(v.template_code, '') = COALESCE(sr.template_code, '')
WHERE u.social_id = 'dev-default-user'
  AND u.provider = 'GOOGLE'
  AND NOT EXISTS (
      SELECT 1
      FROM strategy_rule_params existing
      WHERE existing.strategy_rule_id = sr.id
        AND existing.param_order = v.param_order
        AND existing.param_key = v.param_key
  );
