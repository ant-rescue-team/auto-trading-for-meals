-- leaderboard_snapshots 테이블에 trading_mode 컬럼 추가
-- 모의투자(PAPER) / 실전투자(LIVE) 별도 랭킹을 위해 필요

ALTER TABLE leaderboard_snapshots
    ADD COLUMN IF NOT EXISTS trading_mode VARCHAR(20) NOT NULL DEFAULT 'PAPER';

-- 기존 UNIQUE 제약조건 제거 후, trading_mode를 포함한 새 UNIQUE 제약조건 추가
ALTER TABLE leaderboard_snapshots
    DROP CONSTRAINT IF EXISTS uk_leaderboard_snapshots;

ALTER TABLE leaderboard_snapshots
    ADD CONSTRAINT uk_leaderboard_snapshots
        UNIQUE (calculated_at, period_type, trading_mode, user_id);

-- trading_mode를 포함한 인덱스 갱신
DROP INDEX IF EXISTS idx_leaderboard_snapshots_rank;
DROP INDEX IF EXISTS idx_leaderboard_snapshots_mdd;
DROP INDEX IF EXISTS idx_leaderboard_snapshots_win_rate;

CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_rank
    ON leaderboard_snapshots(calculated_at, period_type, trading_mode, current_rank ASC);

CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_mdd
    ON leaderboard_snapshots(calculated_at, period_type, trading_mode, mdd ASC);

CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_win_rate
    ON leaderboard_snapshots(calculated_at, period_type, trading_mode, win_rate DESC);
