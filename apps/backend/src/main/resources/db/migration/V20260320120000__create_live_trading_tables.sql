-- =============================================================
-- 자동매매 라이브 트레이딩 관련 테이블
-- =============================================================

-- ① 자동매매 세션 (시작 / 일시정지 / 중단 이력)
CREATE TABLE IF NOT EXISTS live_trading_sessions (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    strategy_id     BIGINT       NOT NULL REFERENCES strategy_drafts(id),
    trading_mode    VARCHAR(10)  NOT NULL,                  -- PAPER | LIVE
    status          VARCHAR(20)  NOT NULL DEFAULT 'RUNNING',-- RUNNING | PAUSED | STOPPED
    stop_type       VARCHAR(20),                            -- MARKET | SEQUENTIAL (중단 시)
    started_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    stopped_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT lts_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    CONSTRAINT lts_status_chk       CHECK (status IN ('RUNNING', 'PAUSED', 'STOPPED')),
    CONSTRAINT lts_stop_type_chk    CHECK (stop_type IS NULL OR stop_type IN ('MARKET', 'SEQUENTIAL'))
);

CREATE INDEX IF NOT EXISTS idx_lts_user_strategy
    ON live_trading_sessions(user_id, strategy_id);

CREATE INDEX IF NOT EXISTS idx_lts_user_status
    ON live_trading_sessions(user_id, status);

-- ② 자동매매 체결 내역 (KIS API 주문 체결 시 기록)
CREATE TABLE IF NOT EXISTS live_trading_executions (
    id              BIGSERIAL PRIMARY KEY,
    session_id      BIGINT        NOT NULL REFERENCES live_trading_sessions(id),
    user_id         BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    strategy_id     BIGINT        NOT NULL,
    trading_mode    VARCHAR(10)   NOT NULL,
    symbol_code     VARCHAR(12)   NOT NULL,
    symbol_name     VARCHAR(120)  NOT NULL,
    side            VARCHAR(4)    NOT NULL,          -- BUY | SELL
    quantity        BIGINT        NOT NULL,
    price           BIGINT        NOT NULL,           -- 체결단가 (원)
    amount          BIGINT        NOT NULL,           -- 체결금액 = price * quantity
    pnl_rate        DECIMAL(10,4),                   -- 손익률 % (매도 시)
    order_no        VARCHAR(40),                     -- KIS 주문번호
    executed_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT lte_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    CONSTRAINT lte_side_chk         CHECK (side IN ('BUY', 'SELL'))
);

CREATE INDEX IF NOT EXISTS idx_lte_session
    ON live_trading_executions(session_id);

CREATE INDEX IF NOT EXISTS idx_lte_user_executed
    ON live_trading_executions(user_id, executed_at DESC);

-- ③ 전략별 일별 성과 스냅샷 (누적수익률 / MDD / 승률 추적용)
CREATE TABLE IF NOT EXISTS live_strategy_daily_performance (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    strategy_id         BIGINT       NOT NULL REFERENCES strategy_drafts(id),
    trading_mode        VARCHAR(10)  NOT NULL,
    trade_date          DATE         NOT NULL,
    total_asset         BIGINT       NOT NULL DEFAULT 0,   -- 당일 종가 기준 총 자산
    daily_pnl           BIGINT       NOT NULL DEFAULT 0,   -- 당일 손익액
    daily_pnl_rate      DECIMAL(10,4) NOT NULL DEFAULT 0,  -- 당일 손익률 %
    cumulative_pnl      BIGINT       NOT NULL DEFAULT 0,   -- 누적 손익액
    cumulative_return   DECIMAL(10,4) NOT NULL DEFAULT 0,  -- 누적 수익률 %
    mdd                 DECIMAL(10,4) NOT NULL DEFAULT 0,  -- 최대낙폭 % (음수)
    win_count           INT          NOT NULL DEFAULT 0,   -- 매도 수익 건수
    total_trade_count   INT          NOT NULL DEFAULT 0,   -- 총 매도 건수 (승률 분모)
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT lsdp_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE')),
    UNIQUE (user_id, strategy_id, trading_mode, trade_date)
);

CREATE INDEX IF NOT EXISTS idx_lsdp_user_strategy_date
    ON live_strategy_daily_performance(user_id, strategy_id, trade_date DESC);