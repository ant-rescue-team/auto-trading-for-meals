package com.atm.domain.glossary.dto;

import com.atm.domain.glossary.entity.Glossary;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.Map;

@Getter
@Builder
public class GlossarySearchResponse {
    private String id;
    private String level;
    private boolean isGuide;
    private String termKo;
    private String termEn;
    private String category;
    private String shortDefinition;
    private String easyExplanation;
    private String detailedDefinition;
    private List<String> aliases;
    private List<String> searchKeywords;
    private List<String> relatedTerms;
    private List<String> whyItMatters;
    private List<String> howToReadOrUse;
    private List<String> cautions;
    private String oatmealContext;
    private List<Map<String, String>> examples;
    private Integer sortOrder;
    private double searchScore; // RRF or Hybrid Score

    public static GlossarySearchResponse fromEntity(Glossary glossary, double score) {
        return GlossarySearchResponse.builder()
                .id(glossary.getId())
                .level(glossary.getLevel())
                .isGuide(glossary.isGuide())
                .termKo(glossary.getTermKo())
                .termEn(glossary.getTermEn())
                .category(glossary.getCategory())
                .shortDefinition(glossary.getShortDefinition())
                .easyExplanation(glossary.getEasyExplanation())
                .detailedDefinition(glossary.getDetailedDefinition())
                .aliases(glossary.getAliases())
                .searchKeywords(glossary.getSearchKeywords())
                .relatedTerms(glossary.getRelatedTerms())
                .whyItMatters(glossary.getWhyItMatters())
                .howToReadOrUse(glossary.getHowToReadOrUse())
                .cautions(glossary.getCautions())
                .oatmealContext(glossary.getOatmealContext())
                .examples(glossary.getExamples())
                .sortOrder(glossary.getSortOrder())
                .searchScore(score)
                .build();
    }
}
