-- =========================================================
-- symbols: sector VARCHAR(60) → VARCHAR(120)
--          industry VARCHAR(60) → TEXT
-- =========================================================
ALTER TABLE symbols
    ALTER COLUMN sector   TYPE VARCHAR(120),
    ALTER COLUMN industry TYPE TEXT;
