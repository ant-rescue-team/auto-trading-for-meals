ALTER TABLE users
    ADD COLUMN IF NOT EXISTS last_viewed_symbol_id BIGINT;

CREATE INDEX IF NOT EXISTS users_last_viewed_symbol_id_idx
    ON users(last_viewed_symbol_id);
