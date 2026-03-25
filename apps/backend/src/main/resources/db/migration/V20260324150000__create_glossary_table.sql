CREATE TABLE IF NOT EXISTS glossary (
    id VARCHAR(50) PRIMARY KEY,
    level VARCHAR(20) NOT NULL,
    sort_order INT NOT NULL,
    term_ko VARCHAR(100) NOT NULL,
    term_en VARCHAR(100) NOT NULL,
    aliases JSONB,
    category VARCHAR(100),
    short_definition TEXT,
    easy_explanation TEXT,
    detailed_definition TEXT,
    why_it_matters JSONB,
    how_to_read_or_use JSONB,
    examples JSONB,
    related_terms JSONB,
    cautions JSONB,
    oatmeal_context TEXT,
    search_keywords JSONB,
    search_vector vector(3072),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_glossary_term_ko_trgm ON glossary USING gin (term_ko gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_glossary_term_en_trgm ON glossary USING gin (term_en gin_trgm_ops);

