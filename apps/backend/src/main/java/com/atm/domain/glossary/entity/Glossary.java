package com.atm.domain.glossary.entity;

import org.hibernate.annotations.ColumnTransformer;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "glossary")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Glossary {

    @Id
    @Column(name = "id", length = 50)
    private String id;

    @Column(name = "level", length = 20, nullable = false)
    private String level;

    @Column(name = "is_guide", nullable = false)
    private boolean isGuide;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "term_ko", length = 100, nullable = false)
    private String termKo;

    @Column(name = "term_en", length = 100, nullable = false)
    private String termEn;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "aliases", columnDefinition = "jsonb")
    private List<String> aliases;

    @Column(name = "category", length = 100)
    private String category;

    @Column(name = "short_definition", columnDefinition = "text")
    private String shortDefinition;

    @Column(name = "easy_explanation", columnDefinition = "text")
    private String easyExplanation;

    @Column(name = "detailed_definition", columnDefinition = "text")
    private String detailedDefinition;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "why_it_matters", columnDefinition = "jsonb")
    private List<String> whyItMatters;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "how_to_read_or_use", columnDefinition = "jsonb")
    private List<String> howToReadOrUse;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "examples", columnDefinition = "jsonb")
    private List<Map<String, String>> examples;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "related_terms", columnDefinition = "jsonb")
    private List<String> relatedTerms;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "cautions", columnDefinition = "jsonb")
    private List<String> cautions;

    @Column(name = "oatmeal_context", columnDefinition = "text")
    private String oatmealContext;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "search_keywords", columnDefinition = "jsonb")
    private List<String> searchKeywords;

    @Column(name = "search_vector", columnDefinition = "vector(3072)")
    @ColumnTransformer(read = "search_vector::text", write = "?::vector")
    private String searchVector;

    public void updateSearchVector(String searchVector) {
        this.searchVector = searchVector;
    }

    @Column(name = "created_at", insertable = false, updatable = false)
    private ZonedDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private ZonedDateTime updatedAt;

    @Builder
    public Glossary(String id, String level, boolean isGuide, int sortOrder, String termKo, String termEn, List<String> aliases,
                    String category, String shortDefinition, String easyExplanation, String detailedDefinition,
                    List<String> whyItMatters, List<String> howToReadOrUse, List<Map<String, String>> examples,
                    List<String> relatedTerms, List<String> cautions, String oatmealContext, List<String> searchKeywords,
                    String searchVector) {
        this.id = id;
        this.level = level;
        this.isGuide = isGuide;
        this.sortOrder = sortOrder;
        this.termKo = termKo;
        this.termEn = termEn;
        this.aliases = aliases;
        this.category = category;
        this.shortDefinition = shortDefinition;
        this.easyExplanation = easyExplanation;
        this.detailedDefinition = detailedDefinition;
        this.whyItMatters = whyItMatters;
        this.howToReadOrUse = howToReadOrUse;
        this.examples = examples;
        this.relatedTerms = relatedTerms;
        this.cautions = cautions;
        this.oatmealContext = oatmealContext;
        this.searchKeywords = searchKeywords;
        this.searchVector = searchVector;
    }
}
