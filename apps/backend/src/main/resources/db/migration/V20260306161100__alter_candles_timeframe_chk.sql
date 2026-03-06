ALTER TABLE candles DROP CONSTRAINT IF EXISTS candles_timeframe_chk;
ALTER TABLE candles ADD CONSTRAINT candles_timeframe_chk CHECK (timeframe IN ('1d','1w','1M','1m'));
