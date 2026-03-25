ALTER TABLE glossary ADD COLUMN is_guide BOOLEAN DEFAULT FALSE;

-- 기존 guide_term 에 대한 북마크를 원본 용어(초급, 중급, 고급)의 북마크로 이관
-- 만약 이미 원본 용어를 예약했다면 (user_id, glossary_id) conflict가 발생하므로 DO NOTHING 처리
INSERT INTO glossary_bookmarks (user_id, glossary_id, created_at)
SELECT gb.user_id, base_g.id, gb.created_at
FROM glossary_bookmarks gb
JOIN glossary guide_g ON gb.glossary_id = guide_g.id
JOIN glossary base_g ON guide_g.term_ko = base_g.term_ko
WHERE guide_g.level = 'guide' AND base_g.level != 'guide'
ON CONFLICT (user_id, glossary_id) DO NOTHING;

-- 기존 guide_term 에 대한 북마크 완전히 삭제
DELETE FROM glossary_bookmarks
WHERE glossary_id IN (
    SELECT id FROM glossary WHERE level = 'guide'
);

-- 기존 guide_term 완전히 삭제
DELETE FROM glossary WHERE level = 'guide';
