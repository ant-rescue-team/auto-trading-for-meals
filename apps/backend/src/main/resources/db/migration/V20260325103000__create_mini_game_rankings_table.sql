CREATE TABLE IF NOT EXISTS mini_game_rankings (
    id         BIGSERIAL    PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    score      INT          NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_mini_game_rankings_score CHECK (score >= 0)
);

CREATE INDEX IF NOT EXISTS idx_mini_game_rankings_score_created
    ON mini_game_rankings(score DESC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_mini_game_rankings_user_id
    ON mini_game_rankings(user_id);
