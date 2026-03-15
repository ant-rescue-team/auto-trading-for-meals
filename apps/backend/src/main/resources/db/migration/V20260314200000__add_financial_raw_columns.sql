-- =========================================================
-- fundamentals_annual: 재무제표 원천 데이터 컬럼 추가
--   매출액, 당기순이익, 자산총계, 부채총계, 자본총계, 현금성자산
-- =========================================================
ALTER TABLE fundamentals_annual
    ADD COLUMN IF NOT EXISTS revenue           NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS net_income        NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS total_assets      NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS total_liabilities NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS total_equity      NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS cash              NUMERIC(24,4);

-- =========================================================
-- fundamentals_half: 동일 컬럼 추가
-- =========================================================
ALTER TABLE fundamentals_half
    ADD COLUMN IF NOT EXISTS revenue           NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS net_income        NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS total_assets      NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS total_liabilities NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS total_equity      NUMERIC(24,4),
    ADD COLUMN IF NOT EXISTS cash              NUMERIC(24,4);

-- =========================================================
-- symbols: 관리종목 / 거래정지 플래그 추가
-- =========================================================
ALTER TABLE symbols
    ADD COLUMN IF NOT EXISTS is_administrative_issue BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS is_trading_halted       BOOLEAN NOT NULL DEFAULT false;
