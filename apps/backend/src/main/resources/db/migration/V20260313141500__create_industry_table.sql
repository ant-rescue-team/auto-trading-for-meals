-- =========================================================
-- 10) industries (계층형 산업/업종)
-- =========================================================
CREATE TABLE industries (
    id             BIGSERIAL    PRIMARY KEY,
    parent_id      BIGINT       REFERENCES industries(id),
    name           VARCHAR(120) NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uk_industries_parent_name UNIQUE (parent_id, name)
);

-- symbols 테이블에 industry_id 외래키 추가
ALTER TABLE symbols
    ADD COLUMN industry_id BIGINT REFERENCES industries(id);

CREATE INDEX symbols_industry_id_idx ON symbols(industry_id);
