CREATE TABLE glossary_bookmarks (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    glossary_id VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_glossary_bookmarks_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_glossary_bookmarks_glossary FOREIGN KEY (glossary_id) REFERENCES glossary (id) ON DELETE CASCADE,
    CONSTRAINT uq_glossary_bookmarks_user_glossary UNIQUE (user_id, glossary_id)
);
