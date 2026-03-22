-- =============================================================
-- 통합 마이그레이션
-- 1) user_broker_keys 토큰 컬럼
-- 2) live_trading_positions 생성
-- 3) live_trading_orders 생성
-- =============================================================

-- 1) user_broker_keys 토큰 캐시 컬럼 추가
-- access_token: AES 변환기(@Convert)로 암호화 저장
-- token_expires_at: 토큰 만료시각
ALTER TABLE user_broker_keys
    ADD COLUMN IF NOT EXISTS access_token TEXT,
    ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;

-- 2) 자동매매 세션별 실시간 보유 종목 스냅샷
CREATE TABLE IF NOT EXISTS live_trading_positions (
    id                      BIGSERIAL PRIMARY KEY,
    session_id              BIGINT        NOT NULL REFERENCES live_trading_sessions(id) ON DELETE CASCADE,
    user_id                 BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    strategy_id             BIGINT        NOT NULL REFERENCES strategy_drafts(id),
    trading_mode            VARCHAR(10)   NOT NULL, -- PAPER | LIVE
    symbol_id               BIGINT        REFERENCES symbols(id),
    symbol_code             VARCHAR(12)   NOT NULL,
    symbol_name             VARCHAR(120)  NOT NULL,
    quantity                BIGINT        NOT NULL DEFAULT 0,
    avg_buy_price           BIGINT        NOT NULL DEFAULT 0,
    entry_reference_price   DOUBLE PRECISION,
    entry_date              DATE,
    last_rebalanced_at      TIMESTAMPTZ,
    last_synced_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    status                  VARCHAR(20)   NOT NULL DEFAULT 'OPEN', -- OPEN | CLOSED
    closed_at               TIMESTAMPTZ,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ltp_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    CONSTRAINT ltp_status_chk CHECK (status IN ('OPEN', 'CLOSED')),
    CONSTRAINT ltp_quantity_non_negative_chk CHECK (quantity >= 0),
    CONSTRAINT ltp_avg_buy_price_non_negative_chk CHECK (avg_buy_price >= 0),
    CONSTRAINT ltp_closed_at_chk CHECK (
        (status = 'OPEN' AND closed_at IS NULL)
        OR (status = 'CLOSED' AND closed_at IS NOT NULL)
    ),
    CONSTRAINT ltp_entry_fields_chk CHECK (
        (entry_date IS NULL AND entry_reference_price IS NULL)
        OR (entry_date IS NOT NULL AND entry_reference_price IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_ltp_session_status
    ON live_trading_positions(session_id, status);

CREATE INDEX IF NOT EXISTS idx_ltp_user_strategy_mode_status
    ON live_trading_positions(user_id, strategy_id, trading_mode, status);

CREATE INDEX IF NOT EXISTS idx_ltp_symbol_code
    ON live_trading_positions(symbol_code);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_ltp_open_session_symbol
    ON live_trading_positions(session_id, symbol_code)
    WHERE status = 'OPEN';

-- 3) 자동매매 주문 큐 테이블
CREATE TABLE IF NOT EXISTS live_trading_orders (
    id                  BIGSERIAL PRIMARY KEY,
    session_id          BIGINT        NOT NULL REFERENCES live_trading_sessions(id) ON DELETE CASCADE,
    user_id             BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    strategy_id         BIGINT        NOT NULL REFERENCES strategy_drafts(id),
    trading_mode        VARCHAR(10)   NOT NULL, -- PAPER | LIVE
    symbol_id           BIGINT        REFERENCES symbols(id),
    symbol_code         VARCHAR(12)   NOT NULL,
    symbol_name         VARCHAR(120)  NOT NULL,
    side                VARCHAR(4)    NOT NULL, -- BUY | SELL
    quantity            BIGINT        NOT NULL,
    order_type          VARCHAR(30)   NOT NULL,
    dispatch_mode       VARCHAR(20)   NOT NULL, -- REALTIME | BATCH_OPEN
    priority            SMALLINT      NOT NULL DEFAULT 0,
    status              VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    scheduled_at        TIMESTAMPTZ,
    requested_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    queued_at           TIMESTAMPTZ,
    sent_at             TIMESTAMPTZ,
    filled_at           TIMESTAMPTZ,
    failed_at           TIMESTAMPTZ,
    broker_order_no     VARCHAR(40),
    fail_reason         TEXT,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT lto_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    CONSTRAINT lto_side_chk CHECK (side IN ('BUY', 'SELL')),
    CONSTRAINT lto_dispatch_mode_chk CHECK (dispatch_mode IN ('REALTIME', 'BATCH_OPEN')),
    CONSTRAINT lto_status_chk CHECK (status IN ('PENDING', 'QUEUED', 'SENT', 'FILLED', 'FAILED', 'CANCELED')),
    CONSTRAINT lto_order_type_chk CHECK (
        order_type IN (
            'OPENING_BUY',
            'REBALANCE_BUY',
            'REBALANCE_SELL',
            'STOP_LOSS',
            'FORCE_LIQUIDATION',
            'MANUAL'
        )
    ),
    CONSTRAINT lto_quantity_positive_chk CHECK (quantity > 0),
    CONSTRAINT lto_priority_range_chk CHECK (priority BETWEEN 0 AND 1000)
);

CREATE INDEX IF NOT EXISTS idx_lto_status_dispatch_priority_requested
    ON live_trading_orders(status, dispatch_mode, priority DESC, requested_at ASC);

CREATE INDEX IF NOT EXISTS idx_lto_user_status
    ON live_trading_orders(user_id, status, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_lto_session_status
    ON live_trading_orders(session_id, status, requested_at DESC);

-- 4) strategy_backtests 승률 컬럼 추가
ALTER TABLE strategy_backtests
    ADD COLUMN IF NOT EXISTS win_rate DOUBLE PRECISION;

-- 5) 한 유저의 같은 거래모드(PAPER|LIVE) 내 활성 자동매매 세션(RUNNING|PAUSED) 1개 제한
DROP INDEX IF EXISTS uidx_lts_active_user_strategy;
DROP INDEX IF EXISTS uidx_lts_active_user;
DROP INDEX IF EXISTS uidx_lts_single_active_user;

CREATE UNIQUE INDEX IF NOT EXISTS uidx_lts_active_user_mode
    ON live_trading_sessions(user_id, trading_mode)
    WHERE status IN ('RUNNING', 'PAUSED');

-- 6) 주문 재시도 컬럼/제약/인덱스 추가
ALTER TABLE live_trading_orders
    ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS max_retry INTEGER NOT NULL DEFAULT 3,
    ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_error_code VARCHAR(40);

ALTER TABLE live_trading_orders
    DROP CONSTRAINT IF EXISTS lto_retry_count_non_negative_chk;

ALTER TABLE live_trading_orders
    ADD CONSTRAINT lto_retry_count_non_negative_chk CHECK (retry_count >= 0);

ALTER TABLE live_trading_orders
    DROP CONSTRAINT IF EXISTS lto_max_retry_non_negative_chk;

ALTER TABLE live_trading_orders
    ADD CONSTRAINT lto_max_retry_non_negative_chk CHECK (max_retry >= 0);

CREATE INDEX IF NOT EXISTS idx_lto_status_next_retry
    ON live_trading_orders(status, next_retry_at);

-- 7) 자동매매 감사 로그 테이블
CREATE TABLE IF NOT EXISTS live_trading_audit_logs (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id      BIGINT        REFERENCES live_trading_sessions(id) ON DELETE SET NULL,
    strategy_id     BIGINT        REFERENCES strategy_drafts(id),
    trading_mode    VARCHAR(10)   NOT NULL,
    action          VARCHAR(30)   NOT NULL,
    detail          TEXT,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ltal_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    CONSTRAINT ltal_action_chk CHECK (
        action IN (
            'START',
            'STOP',
            'SWITCH_STRATEGY',
            'SWITCH_TRADING_MODE',
            'PAUSE',
            'RESUME'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_ltal_user_created
    ON live_trading_audit_logs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ltal_user_mode_created
    ON live_trading_audit_logs(user_id, trading_mode, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ltal_session_created
    ON live_trading_audit_logs(session_id, created_at DESC);

-- 8) strategy_backtest_defaults 백테스트 기간 모드 추가
ALTER TABLE strategy_backtest_defaults
    ADD COLUMN IF NOT EXISTS backtest_range_mode VARCHAR(20);

UPDATE strategy_backtest_defaults
SET backtest_range_mode = COALESCE(NULLIF(TRIM(backtest_range_mode), ''), 'TO_TODAY');

ALTER TABLE strategy_backtest_defaults
    ALTER COLUMN backtest_range_mode SET DEFAULT 'TO_TODAY';

ALTER TABLE strategy_backtest_defaults
    ALTER COLUMN backtest_range_mode SET NOT NULL;

-- 9) 자동매매 중단 타입 확장
-- 기존: MARKET | SEQUENTIAL
-- 변경: MARKET | KEEP (기존 데이터 호환을 위해 SEQUENTIAL도 허용)
ALTER TABLE live_trading_sessions
    DROP CONSTRAINT IF EXISTS lts_stop_type_chk;

ALTER TABLE live_trading_sessions
    ADD CONSTRAINT lts_stop_type_chk
        CHECK (stop_type IS NULL OR stop_type IN ('MARKET', 'KEEP', 'SEQUENTIAL'));
