-- =========================================================
-- symbols 유니버스/industry_code + 전략 정규화 스키마 통합
-- (V20260315213000, V20260315224000, V20260315233000, V20260315234500 통합)
-- =========================================================
ALTER TABLE symbols
    ADD COLUMN IF NOT EXISTS is_kospi200 BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_krx300 BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS symbols_is_kospi200_idx
    ON symbols(is_kospi200)
    WHERE is_kospi200 = TRUE;

CREATE INDEX IF NOT EXISTS symbols_is_krx300_idx
    ON symbols(is_krx300)
    WHERE is_krx300 = TRUE;

-- =========================================================
-- industries / symbols industry_code 기반 매핑 컬럼
-- =========================================================
ALTER TABLE industries
    ADD COLUMN IF NOT EXISTS code VARCHAR(40);

ALTER TABLE symbols
    ADD COLUMN IF NOT EXISTS industry_code VARCHAR(40);

CREATE UNIQUE INDEX IF NOT EXISTS uk_industries_code
    ON industries(code)
    WHERE code IS NOT NULL AND code <> '';

CREATE INDEX IF NOT EXISTS symbols_industry_code_idx
    ON symbols(industry_code);

-- 업종명 길이가 120을 초과할 수 있어 TEXT로 확장
ALTER TABLE industries
    ALTER COLUMN name TYPE TEXT;

-- =========================================================
-- sector_major 제약 완화
-- =========================================================
ALTER TABLE symbols
    DROP CONSTRAINT IF EXISTS symbols_sector_major_chk;

ALTER TABLE symbols
    ALTER COLUMN sector_major TYPE VARCHAR(120);

ALTER TABLE symbols
    ALTER COLUMN sector_minor TYPE TEXT;

-- =========================================================
-- 전략 저장: JSON 테이블 제거 + 정규화 테이블
-- =========================================================
DROP TABLE IF EXISTS strategy_workspaces;

CREATE TABLE IF NOT EXISTS strategy_backtest_defaults (
    id              BIGSERIAL   PRIMARY KEY,
    user_id         BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_date      VARCHAR(20) NOT NULL,
    end_date        VARCHAR(20) NOT NULL,
    fee             VARCHAR(20) NOT NULL,
    slippage        VARCHAR(20) NOT NULL,
    capital         VARCHAR(30) NOT NULL,
    rebalance_cycle VARCHAR(20) NOT NULL,
    max_holdings    VARCHAR(20) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uk_strategy_backtest_defaults_user_id UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS strategy_drafts (
    id                 BIGSERIAL    PRIMARY KEY,
    user_id            BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id          VARCHAR(120) NOT NULL,
    name               VARCHAR(255) NOT NULL,
    description        TEXT         NOT NULL,
    status             VARCHAR(20)  NOT NULL,
    target_mode        VARCHAR(20)  NOT NULL,
    backtest_state     VARCHAR(20)  NOT NULL,
    ui_mode            VARCHAR(20)  NOT NULL,
    is_completed       BOOLEAN      NOT NULL DEFAULT false,
    has_completed_once BOOLEAN      NOT NULL DEFAULT false,
    editing_section    VARCHAR(30),
    saved_strategy_id  VARCHAR(120),
    display_order      INT          NOT NULL DEFAULT 1,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uk_strategy_drafts_user_client_id UNIQUE (user_id, client_id)
);

CREATE TABLE IF NOT EXISTS strategy_scope_markets (
    id                BIGSERIAL   PRIMARY KEY,
    strategy_draft_id BIGINT      NOT NULL REFERENCES strategy_drafts(id) ON DELETE CASCADE,
    market            VARCHAR(20) NOT NULL,
    CONSTRAINT uk_strategy_scope_markets_strategy_market UNIQUE (strategy_draft_id, market)
);

CREATE TABLE IF NOT EXISTS strategy_scope_symbols (
    id                BIGSERIAL    PRIMARY KEY,
    strategy_draft_id BIGINT       NOT NULL REFERENCES strategy_drafts(id) ON DELETE CASCADE,
    symbol_id         BIGINT,
    code              VARCHAR(12),
    name              VARCHAR(120),
    market            VARCHAR(20),
    sector_major      TEXT,
    sector_minor      TEXT
);

CREATE TABLE IF NOT EXISTS strategy_scope_sector_majors (
    id                BIGSERIAL    PRIMARY KEY,
    strategy_draft_id BIGINT       NOT NULL REFERENCES strategy_drafts(id) ON DELETE CASCADE,
    sector_major      TEXT         NOT NULL,
    CONSTRAINT uk_strategy_scope_sector_majors_strategy_major UNIQUE (strategy_draft_id, sector_major)
);

CREATE TABLE IF NOT EXISTS strategy_scope_sector_minors (
    id                BIGSERIAL    PRIMARY KEY,
    strategy_draft_id BIGINT       NOT NULL REFERENCES strategy_drafts(id) ON DELETE CASCADE,
    sector_major      TEXT         NOT NULL,
    sector_minor      TEXT         NOT NULL,
    CONSTRAINT uk_strategy_scope_sector_minors_strategy_minor UNIQUE (strategy_draft_id, sector_major, sector_minor)
);

CREATE TABLE IF NOT EXISTS strategy_rules (
    id                BIGSERIAL   PRIMARY KEY,
    strategy_draft_id BIGINT      NOT NULL REFERENCES strategy_drafts(id) ON DELETE CASCADE,
    section           VARCHAR(20) NOT NULL,
    rule_order        INT         NOT NULL,
    template_code     VARCHAR(80),
    expression        TEXT        NOT NULL,
    enabled           BOOLEAN     NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS strategy_rule_params (
    id               BIGSERIAL   PRIMARY KEY,
    strategy_rule_id BIGINT      NOT NULL REFERENCES strategy_rules(id) ON DELETE CASCADE,
    param_order      INT         NOT NULL,
    param_key        VARCHAR(80) NOT NULL,
    param_type       VARCHAR(20) NOT NULL,
    param_value      TEXT        NOT NULL,
    unit             VARCHAR(30)
);

CREATE INDEX IF NOT EXISTS strategy_drafts_user_order_idx
    ON strategy_drafts(user_id, display_order);
CREATE INDEX IF NOT EXISTS strategy_scope_markets_strategy_idx
    ON strategy_scope_markets(strategy_draft_id);
CREATE INDEX IF NOT EXISTS strategy_scope_symbols_strategy_idx
    ON strategy_scope_symbols(strategy_draft_id);
CREATE INDEX IF NOT EXISTS strategy_scope_sector_majors_strategy_idx
    ON strategy_scope_sector_majors(strategy_draft_id);
CREATE INDEX IF NOT EXISTS strategy_scope_sector_minors_strategy_idx
    ON strategy_scope_sector_minors(strategy_draft_id);
CREATE INDEX IF NOT EXISTS strategy_rules_strategy_section_order_idx
    ON strategy_rules(strategy_draft_id, section, rule_order);
CREATE INDEX IF NOT EXISTS strategy_rule_params_rule_order_idx
    ON strategy_rule_params(strategy_rule_id, param_order);
