ALTER TABLE candles DROP CONSTRAINT IF EXISTS candles_timeframe_chk;

UPDATE candles SET timeframe = 'D' WHERE timeframe IN ('1d', 'D1');
UPDATE candles SET timeframe = 'W' WHERE timeframe IN ('1w', 'W1');
UPDATE candles SET timeframe = 'M' WHERE timeframe IN ('1M', 'M1');
UPDATE candles SET timeframe = 'MIN' WHERE timeframe IN ('1m', 'MIN1');

ALTER TABLE candles ADD CONSTRAINT candles_timeframe_chk CHECK (timeframe IN ('D','W','M','MIN'));
