ALTER TABLE portfolio_accounts
ADD COLUMN IF NOT EXISTS initial_asset NUMERIC(24, 4) NOT NULL DEFAULT 0;

UPDATE portfolio_accounts pa
SET initial_asset = earliest.total_asset
FROM (
    SELECT DISTINCT ON (portfolio_id)
        portfolio_id,
        total_asset
    FROM portfolio_history_daily
    ORDER BY portfolio_id, trade_date ASC
) earliest
WHERE pa.id = earliest.portfolio_id
  AND pa.initial_asset = 0;

UPDATE portfolio_accounts
SET initial_asset = total_asset
WHERE initial_asset = 0
  AND total_asset > 0;
