-- =============================================================
-- 동일 (user_id, strategy_id) 에 대해 RUNNING|PAUSED 세션이
-- 동시에 두 건 이상 생성되는 것을 DB 레벨에서 방지하는 Partial Unique Index.
--
-- - 서로 다른 strategy_id 끼리는 제약이 없으므로 한 계좌에서 여러 전략 동시 실행 허용.
-- - STOPPED 세션은 이력 보존용이므로 제약 대상에서 제외.
-- =============================================================
CREATE UNIQUE INDEX IF NOT EXISTS uidx_lts_active_user_strategy
    ON live_trading_sessions(user_id, strategy_id)
    WHERE status IN ('RUNNING', 'PAUSED');