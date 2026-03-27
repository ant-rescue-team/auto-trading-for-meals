package com.atm.domain.glossary.repository;

import com.atm.domain.glossary.entity.Glossary;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GlossaryRepository extends JpaRepository<Glossary, String> {

    @Modifying
    @Query("UPDATE Glossary g SET g.isGuide = true WHERE g.termKo IN :termKos")
    void updateIsGuideByTermKos(@Param("termKos") List<String> termKos);

    @Query(value = """
            SELECT g.id, g.level, g.is_guide, g.sort_order, g.term_ko, g.term_en, g.aliases,
                   g.category, g.short_definition, g.easy_explanation, g.detailed_definition,
                   g.why_it_matters, g.how_to_read_or_use, g.examples, g.related_terms,
                   g.cautions, g.oatmeal_context, g.search_keywords,
                   g.search_vector\\:\\:text as search_vector,
                   g.created_at, g.updated_at
            FROM glossary g
            WHERE g.search_vector IS NULL
            """, nativeQuery = true)
    List<Glossary> findBySearchVectorIsNull();

    // 1. Keyword search using pg_trgm
    // This query searches across term_ko, term_en, aliases, and search_keywords.
    // It returns matches ordered by similarity (using <-> operator, where smaller is more similar).
    @Query(value = """
            SELECT g.id, g.level, g.is_guide, g.sort_order, g.term_ko, g.term_en, g.aliases, 
                   g.category, g.short_definition, g.easy_explanation, g.detailed_definition, 
                   g.why_it_matters, g.how_to_read_or_use, g.examples, g.related_terms, 
                   g.cautions, g.oatmeal_context, g.search_keywords, 
                   g.search_vector\\:\\:text as search_vector, 
                   g.created_at, g.updated_at 
            FROM glossary g
            WHERE g.term_ko ILIKE CONCAT('%', :keyword, '%')
               OR g.term_en ILIKE CONCAT('%', :keyword, '%')
               OR g.aliases\\:\\:text ILIKE CONCAT('%', :keyword, '%')
               OR g.search_keywords\\:\\:text ILIKE CONCAT('%', :keyword, '%')
               OR g.term_ko % :keyword
            ORDER BY g.term_ko <-> :keyword ASC
            LIMIT :limit
            """, nativeQuery = true)
    List<Glossary> searchByKeywordTrgm(@Param("keyword") String keyword, @Param("limit") int limit);

    // 2. Semantic search using pgvector
    // This query searches for terms semantically similar to the provided vector.
    // The vector format should be a string like '[0.1, 0.2, ...]'
    @Query(value = """
            SELECT g.id, g.level, g.is_guide, g.sort_order, g.term_ko, g.term_en, g.aliases, 
                   g.category, g.short_definition, g.easy_explanation, g.detailed_definition, 
                   g.why_it_matters, g.how_to_read_or_use, g.examples, g.related_terms, 
                   g.cautions, g.oatmeal_context, g.search_keywords, 
                   g.search_vector\\:\\:text as search_vector, 
                   g.created_at, g.updated_at 
            FROM glossary g
            ORDER BY g.search_vector <=> CAST(:queryVector AS vector) ASC
            LIMIT :limit
            """, nativeQuery = true)
    List<Glossary> searchByVectorDistance(@Param("queryVector") String queryVector, @Param("limit") int limit);
}
