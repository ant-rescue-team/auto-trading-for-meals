-- =========================================================
-- 댓글 대댓글 구조 대비: parent_id 추가
-- =========================================================
ALTER TABLE comments ADD COLUMN IF NOT EXISTS parent_id BIGINT;

ALTER TABLE comments
    ADD CONSTRAINT fk_comments_parent
    FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE;

-- =========================================================
-- 리더보드 인덱스 최적화: 중복 결합 인덱스 정리
-- 기존 유니크 제약조건(calculated_at, period_type, user_id)이
-- 이미 인덱싱하므로, 정렬용 인덱스만 유지
-- =========================================================
DROP INDEX IF EXISTS idx_leaderboard_snapshots_rank;
DROP INDEX IF EXISTS idx_leaderboard_snapshots_mdd;
DROP INDEX IF EXISTS idx_leaderboard_snapshots_win_rate;

-- 조회 빈도가 높은 순위 정렬용 인덱스만 유지
CREATE INDEX IF NOT EXISTS idx_leaderboard_rank_sort
    ON leaderboard_snapshots(calculated_at, period_type, current_rank ASC);
