-- =========================================================
-- symbols 테이블에 대분류/소분류 컬럼 추가
-- =========================================================
ALTER TABLE symbols
    ADD COLUMN IF NOT EXISTS sector_major VARCHAR(30),
    ADD COLUMN IF NOT EXISTS sector_minor VARCHAR(120);

-- sector_major 허용값 제약
ALTER TABLE symbols
    ADD CONSTRAINT symbols_sector_major_chk
        CHECK (sector_major IN (
            'MANUFACTURING','IT','FINANCE','HEALTHCARE',
            'CONSTRUCTION','ENERGY','CONSUMER','MEDIA',
            'TRANSPORT','SERVICE','HOLDING'
        ) OR sector_major IS NULL);

-- 인덱스 추가
CREATE INDEX IF NOT EXISTS symbols_sector_major_idx
    ON symbols(sector_major);

-- =========================================================
-- 기존 sector 값 기반으로 대분류/소분류 분류
-- sector_minor = 기존 sector 원본값 그대로
-- sector_major = 규칙 기반 분류
--
-- CASE 순서가 중요: 더 구체적인 매칭이 먼저 와야 함
-- 예) "의약품 제조업" → HEALTHCARE (먼저 매칭)
--     "철강 제조업"   → MANUFACTURING (나중 매칭)
-- =========================================================
UPDATE symbols
SET
    sector_minor = sector,
    sector_major = CASE

        -- ① 지주회사 우선 처리 (industry 기반)
        WHEN industry ILIKE '%지주%'
            THEN 'HOLDING'

        -- ② IT / 소프트웨어 / 반도체 / 통신
        WHEN sector ILIKE '%반도체%'
          OR sector ILIKE '%소프트웨어%'
          OR sector ILIKE '%컴퓨터%'
          OR sector ILIKE '%전자부품%'
          OR sector ILIKE '%통신%'
          OR sector ILIKE '%정보 서비스%'
          OR sector ILIKE '%정보서비스%'
          OR sector ILIKE '%인터넷%'
          OR sector ILIKE '%영상%음향%통신%'
            THEN 'IT'

        -- ③ 의료 / 바이오 / 제약
        WHEN sector ILIKE '%의약%'
          OR sector ILIKE '%의료%'
          OR sector ILIKE '%바이오%'
          OR sector ILIKE '%제약%'
            THEN 'HEALTHCARE'

        -- ④ 금융 / 보험 / 투자
        WHEN sector ILIKE '%금융%'
          OR sector ILIKE '%보험%'
          OR sector ILIKE '%증권%'
          OR sector ILIKE '%투자%'
          OR sector ILIKE '%은행%'
          OR sector ILIKE '%신탁%'
          OR sector ILIKE '%여신%'
            THEN 'FINANCE'

        -- ⑤ 건설 / 부동산
        WHEN sector ILIKE '%건설%'
          OR sector ILIKE '%부동산%'
          OR sector ILIKE '%건물 건설%'
          OR sector ILIKE '%건축%'
            THEN 'CONSTRUCTION'

        -- ⑥ 에너지 / 화학
        WHEN sector ILIKE '%에너지%'
          OR sector ILIKE '%석유%'
          OR sector ILIKE '%가스%'
          OR sector ILIKE '%화학%'
          OR sector ILIKE '%전지%'
          OR sector ILIKE '%전기%'
          OR sector ILIKE '%발전%'
            THEN 'ENERGY'

        -- ⑦ 소비재 / 유통 / 식품
        WHEN sector ILIKE '%식품%'
          OR sector ILIKE '%음료%'
          OR sector ILIKE '%유통%'
          OR sector ILIKE '%소매%'
          OR sector ILIKE '%도매%'
          OR sector ILIKE '%담배%'
          OR sector ILIKE '%의복%'
          OR sector ILIKE '%섬유%'
          OR sector ILIKE '%봉제%'
          OR sector ILIKE '%가죽%'
          OR sector ILIKE '%화장품%'
            THEN 'CONSUMER'

        -- ⑧ 미디어 / 엔터 / 게임
        WHEN sector ILIKE '%미디어%'
          OR sector ILIKE '%엔터%'
          OR sector ILIKE '%방송%'
          OR sector ILIKE '%영화%'
          OR sector ILIKE '%출판%'
          OR sector ILIKE '%게임%'
          OR sector ILIKE '%오락%'
          OR sector ILIKE '%스포츠%'
            THEN 'MEDIA'

        -- ⑨ 운송 / 물류
        WHEN sector ILIKE '%운송%'
          OR sector ILIKE '%물류%'
          OR sector ILIKE '%항공%'
          OR sector ILIKE '%해운%'
          OR sector ILIKE '%해상%'
          OR sector ILIKE '%육상%'
          OR sector ILIKE '%창고%'
            THEN 'TRANSPORT'

        -- ⑩ 제조업 (포괄적 - 다른 분류에 안 걸린 제조업)
        WHEN sector ILIKE '%제조%'
          OR sector ILIKE '%철강%'
          OR sector ILIKE '%금속%'
          OR sector ILIKE '%기계%'
          OR sector ILIKE '%자동차%'
          OR sector ILIKE '%조선%'
          OR sector ILIKE '%선박%'
          OR sector ILIKE '%고무%'
          OR sector ILIKE '%플라스틱%'
          OR sector ILIKE '%종이%'
          OR sector ILIKE '%목재%'
          OR sector ILIKE '%비금속%'
          OR sector ILIKE '%요업%'
          OR sector ILIKE '%인쇄%'
          OR sector ILIKE '%케이블%'
            THEN 'MANUFACTURING'

        -- ⑪ 나머지 (sector가 있지만 분류 안 된 것)
        WHEN sector IS NOT NULL AND sector != ''
            THEN 'SERVICE'

        -- sector가 NULL이면 분류도 NULL
        ELSE NULL
    END
WHERE sector IS NOT NULL AND sector != '';
