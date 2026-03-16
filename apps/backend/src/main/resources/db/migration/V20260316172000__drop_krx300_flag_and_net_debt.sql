ALTER TABLE fundamentals_annual
DROP COLUMN IF EXISTS net_debt;

ALTER TABLE fundamentals_half
DROP COLUMN IF EXISTS net_debt;

ALTER TABLE fundamentals_annual
DROP COLUMN IF EXISTS cps;

ALTER TABLE fundamentals_half
DROP COLUMN IF EXISTS cps;

ALTER TABLE fundamentals_annual
DROP COLUMN IF EXISTS depreciation_amortization;

ALTER TABLE fundamentals_half
DROP COLUMN IF EXISTS depreciation_amortization;

ALTER TABLE fundamental_snapshots_daily
ADD COLUMN IF NOT EXISTS dividend_yield_pct NUMERIC(6,3);

ALTER TABLE fundamental_snapshots_daily
DROP COLUMN IF EXISTS ev_ebitda_ttm;

ALTER TABLE fundamental_snapshots_daily
DROP COLUMN IF EXISTS pcr_ttm;

ALTER TABLE fundamental_snapshots_daily
DROP COLUMN IF EXISTS market_cap;

ALTER TABLE fundamentals_annual
ADD COLUMN IF NOT EXISTS dividend_yield_pct NUMERIC(6,3);

DROP INDEX IF EXISTS symbols_is_krx300_idx;

ALTER TABLE symbols
DROP COLUMN IF EXISTS is_krx300;
