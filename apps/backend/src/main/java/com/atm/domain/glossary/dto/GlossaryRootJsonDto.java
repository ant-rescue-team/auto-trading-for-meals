package com.atm.domain.glossary.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
public class GlossaryRootJsonDto {
    private String version;
    private String language;
    private String service;
    private String level;
    private String description;
    private List<TermDto> terms;

    @Getter
    @Setter
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class TermDto {
        private String id;
        private String level;
        private int order;
        
        @JsonProperty("term_ko")
        private String termKo;
        
        @JsonProperty("term_en")
        private String termEn;
        
        private List<String> aliases;
        private String category;
        
        @JsonProperty("short_definition")
        private String shortDefinition;
        
        @JsonProperty("easy_explanation")
        private String easyExplanation;
        
        @JsonProperty("detailed_definition")
        private String detailedDefinition;
        
        @JsonProperty("why_it_matters")
        private List<String> whyItMatters;
        
        @JsonProperty("how_to_read_or_use")
        private List<String> howToReadOrUse;
        
        private List<Map<String, String>> examples;
        
        @JsonProperty("related_terms")
        private List<String> relatedTerms;
        
        private List<String> cautions;
        
        @JsonProperty("oatmeal_context")
        private String oatmealContext;
        
        @JsonProperty("search_keywords")
        private List<String> searchKeywords;
    }
}
