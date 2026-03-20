-- =========================================================
-- 포트폴리오(계좌) 기초 테이블 (수익률 집계용)
-- =========================================================
CREATE TABLE IF NOT EXISTS portfolio_accounts (
    id                BIGSERIAL    PRIMARY KEY,                                -- 계좌 고유 식별자
    user_id           BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- 소유자 (사용자 ID)
    strategy_draft_id BIGINT       REFERENCES strategy_drafts(id) ON DELETE SET NULL, -- 연동된 전략 초안 ID
    trading_mode      VARCHAR(20)  NOT NULL,                               -- 모의투자 여부 ('PAPER': 모의투자, 'LIVE': 실전투자)
    total_asset       NUMERIC(24,4) NOT NULL DEFAULT 0,                        -- 현재 총자산 (평가금액 + 예수금)
    cumulative_return NUMERIC(9,4) NOT NULL DEFAULT 0,                         -- 누적 수익률 (%)
    mdd               NUMERIC(9,4) NOT NULL DEFAULT 0,                         -- 최대 낙폭 (%)
    win_rate          NUMERIC(9,4) NOT NULL DEFAULT 0,                         -- 승률 (%)
    status            VARCHAR(20)  NOT NULL DEFAULT 'active',                  -- 현재 구동 상태 ('active', 'paused', 'stopped')
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),                     -- 계좌 생성(연동) 일시
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),                     -- 계좌 정보 최근 갱신 일시
    CONSTRAINT portfolio_trading_mode_chk CHECK (trading_mode IN ('PAPER', 'LIVE'))
);

-- MDD 계산 및 대시보드 그래프(최근 동향)를 위한 일별 총자산 스냅샷
CREATE TABLE IF NOT EXISTS portfolio_history_daily (
    id           BIGSERIAL    PRIMARY KEY,                                     -- 스냅샷 고유 식별자
    portfolio_id BIGINT       NOT NULL REFERENCES portfolio_accounts(id) ON DELETE CASCADE, -- 대상 계좌 ID
    trade_date   DATE         NOT NULL,                                        -- 자산 산출 기준 날짜 (영업일 기준)
    total_asset  NUMERIC(24,4) NOT NULL,                                       -- 해당 일자 장 마감 기준 총자산
    CONSTRAINT uk_portfolio_history_daily UNIQUE (portfolio_id, trade_date)
);

-- =========================================================
-- 리더보드 (랭킹 스냅샷 테이블)
-- =========================================================
CREATE TABLE IF NOT EXISTS leaderboard_snapshots (
    id            BIGSERIAL    PRIMARY KEY,                                    -- 랭킹 기록 고유 식별자
    calculated_at DATE         NOT NULL,                                       -- 랭킹 산출 기준 날짜
    period_type   VARCHAR(20)  NOT NULL,                                       -- 랭킹 기준 기간 ('DAILY': 일간, 'WEEKLY': 주간, 'MONTHLY': 월간, 'ALL_TIME': 누적)
    user_id       BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,      -- 사용자 ID (프로필/닉네임 조인용)
    portfolio_id  BIGINT       NOT NULL REFERENCES portfolio_accounts(id) ON DELETE CASCADE, -- 수익을 낸 수익률 계좌
    current_rank  INT          NOT NULL,                                       -- 현재 순위 (1등, 2등...)
    prev_rank     INT          NOT NULL DEFAULT 0,                             -- 이전 기준일 순위 (순위 등락 폭인 rankChange 계산용)
    return_rate   NUMERIC(9,4) NOT NULL DEFAULT 0,                             -- 해당 집계 기간 동안의 수행 수익률 (%)
    mdd           NUMERIC(9,4) NOT NULL DEFAULT 0,                             -- 해당 집계 기간 내의 최대 낙폭 (%)
    win_rate      NUMERIC(9,4) NOT NULL DEFAULT 0,                             -- 해당 집계 기간 내의 승률 (%)
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),                         -- 레코드 생성 일시
    -- 똑같은 날, 똑같은 기간(예: 오늘 일간랭킹)에 한 사람의 계좌가 여러 번 들어가지 않게 보장
    CONSTRAINT uk_leaderboard_snapshots UNIQUE (calculated_at, period_type, user_id)
);

-- 리더보드 빠른 조회 및 다양한 정렬(수익률 순위, MDD, 승률)을 위한 인덱스
CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_rank 
    ON leaderboard_snapshots(calculated_at, period_type, current_rank ASC);

CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_mdd 
    ON leaderboard_snapshots(calculated_at, period_type, mdd ASC);

CREATE INDEX IF NOT EXISTS idx_leaderboard_snapshots_win_rate 
    ON leaderboard_snapshots(calculated_at, period_type, win_rate DESC);


-- =========================================================
-- 커뮤니티 테이블
-- =========================================================
CREATE TABLE IF NOT EXISTS posts (
    id           BIGSERIAL    PRIMARY KEY,                                     -- 게시글 고유 식별자
    user_id      BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,       -- 작성자 ID
    category     VARCHAR(20)  NOT NULL,                                        -- 게시판 카테고리 ('STRATEGY': 전략, 'DISCUSSION': 종목토론, 'FREE': 자유)
    title        VARCHAR(255) NOT NULL,                                        -- 게시글 제목
    content      TEXT         NOT NULL,                                        -- 게시글 본문 (에디터 사용 시 HTML/Markdown 가능)
    portfolio_id BIGINT       REFERENCES portfolio_accounts(id) ON DELETE SET NULL,  -- (선택 사항) 내 수익률 연동을 위해 선택한 계좌 (이 계좌의 누적수익률, MDD를 게시글에 노출)
    view_count   INT          NOT NULL DEFAULT 0,                              -- 누적 조회수
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),                          -- 작성 일시
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()                           -- 수정 일시
);

CREATE TABLE IF NOT EXISTS comments (
    id         BIGSERIAL    PRIMARY KEY,                                       -- 댓글 고유 식별자
    post_id    BIGINT       NOT NULL REFERENCES posts(id) ON DELETE CASCADE,         -- 원본 게시글 ID
    user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,         -- 댓글 작성자 ID
    content    TEXT         NOT NULL,                                          -- 댓글 내용
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),                            -- 작성 일시
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()                             -- 수정 일시
);

-- 좋아요 등 유저 어뷰징 방지를 위한 테이블 (1인 1글 1버튼 누르기)
CREATE TABLE IF NOT EXISTS post_likes (
    post_id    BIGINT       NOT NULL REFERENCES posts(id) ON DELETE CASCADE,         -- 좋아요 대상 게시글
    user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,         -- 좋아요 누른 사용자
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),                            -- 클릭 일시
    PRIMARY KEY (post_id, user_id)                                             -- 이미 눌렀는지 판별 (PK 활용)
);

-- 카테고리별 (자유, 질문 등) 최신 게시물 페이징 성능을 위한 복합 인덱스
CREATE INDEX IF NOT EXISTS idx_posts_category_created 
    ON posts(category, created_at DESC);
