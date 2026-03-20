-- =============================================================
-- 리더보드·커뮤니티 테이블 최적화 패치
--   V20260319133000 에서 누락된 CHECK 제약 / 인덱스 / like_count 보완
-- =============================================================

-- ─────────────────────────────────────────────
-- 1. portfolio_accounts
--    (a) status 값을 live_trading_sessions 와 통일 (대문자 RUNNING/PAUSED/STOPPED)
--        V20260319133000 에서 소문자 'active' DEFAULT 로 생성되었으나
--        portfolio 도메인 Java 구현이 없는 시점에 교정 (데이터 없음)
--    (b) user_id 단일 인덱스 — "내 포트폴리오 목록" 조회
--    (c) strategy_draft_id 인덱스 — 전략 삭제 시 CASCADE 성능
-- ─────────────────────────────────────────────
-- DEFAULT 값을 대문자로 통일
ALTER TABLE portfolio_accounts
    ALTER COLUMN status SET DEFAULT 'RUNNING';

-- CHECK 제약: live_trading_sessions 와 동일한 값 집합 사용
ALTER TABLE portfolio_accounts
    ADD CONSTRAINT portfolio_status_chk
        CHECK (status IN ('RUNNING', 'PAUSED', 'STOPPED'));

CREATE INDEX IF NOT EXISTS idx_portfolio_accounts_user_id
    ON portfolio_accounts(user_id);

CREATE INDEX IF NOT EXISTS idx_portfolio_accounts_strategy_draft_id
    ON portfolio_accounts(strategy_draft_id);

-- ─────────────────────────────────────────────
-- 2. leaderboard_snapshots
--    (a) period_type CHECK 제약
--    (b) portfolio_id 인덱스 — 포트폴리오 기준 랭킹 역조회
-- ─────────────────────────────────────────────
ALTER TABLE leaderboard_snapshots
    ADD CONSTRAINT leaderboard_period_type_chk
        CHECK (period_type IN ('DAILY', 'WEEKLY', 'MONTHLY', 'ALL_TIME'));

CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_portfolio_id
    ON leaderboard_snapshots(portfolio_id);

-- ─────────────────────────────────────────────
-- 3. posts
--    (a) category CHECK 제약
--    (b) user_id 인덱스 — "내 게시글" 조회
--    (c) like_count 컬럼 추가 — 목록 조회 시 COUNT JOIN 제거
--        (좋아요 누를 때 애플리케이션 레이어에서 원자적으로 ±1)
-- ─────────────────────────────────────────────
ALTER TABLE posts
    ADD CONSTRAINT posts_category_chk
        CHECK (category IN ('STRATEGY', 'DISCUSSION', 'FREE'));

CREATE INDEX IF NOT EXISTS idx_posts_user_id
    ON posts(user_id);

ALTER TABLE posts
    ADD COLUMN IF NOT EXISTS like_count INT NOT NULL DEFAULT 0;

-- ─────────────────────────────────────────────
-- 4. comments
--    (a) post_id 인덱스 — 게시글 댓글 목록 조회 (가장 빈도 높은 쿼리)
--    (b) user_id 인덱스 — "내 댓글" 조회
--    (c) parent_id 인덱스 — 대댓글 조회 (V20260320100000 에서 컬럼 추가됨)
-- ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_comments_post_id
    ON comments(post_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_comments_user_id
    ON comments(user_id);

CREATE INDEX IF NOT EXISTS idx_comments_parent_id
    ON comments(parent_id)
    WHERE parent_id IS NOT NULL;   -- 대댓글만 인덱싱 (partial index)

-- ─────────────────────────────────────────────
-- 5. post_likes
--    user_id 인덱스 — "내가 좋아요한 게시글" 역조회
--    (post_id, user_id) PK 가 이미 post_id 방향 인덱스를 제공함
-- ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_post_likes_user_id
    ON post_likes(user_id);