WITH ranked AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY user_id
            ORDER BY score DESC, updated_at ASC, id ASC
        ) AS rn
    FROM mini_game_rankings
)
DELETE FROM mini_game_rankings mgr
USING ranked r
WHERE mgr.id = r.id
  AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uidx_mini_game_rankings_user_id
    ON mini_game_rankings(user_id);

CREATE INDEX IF NOT EXISTS idx_mini_game_rankings_score_updated_id
    ON mini_game_rankings(score DESC, updated_at ASC, id ASC);
