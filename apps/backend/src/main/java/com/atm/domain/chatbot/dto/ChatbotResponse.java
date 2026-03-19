package com.atm.domain.chatbot.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Getter
public class ChatbotResponse {

    private final String aiMessage;
    private final RecommendedStrategy recommendedStrategy;

    @Builder
    private ChatbotResponse(String aiMessage, RecommendedStrategy recommendedStrategy) {
        this.aiMessage = aiMessage;
        this.recommendedStrategy = recommendedStrategy;
    }

    public static ChatbotResponse of(String aiMessage) {
        return ChatbotResponse.builder()
                .aiMessage(aiMessage)
                .recommendedStrategy(null)
                .build();
    }

    @Getter
    @NoArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class RecommendedStrategy {
        private String name;
        private String description;
        private ScopeInfo scope;
        private BuyPriorityInfo buyPriority;
        private Map<String, List<RuleInfo>> rulesBySection;

        @Builder
        public RecommendedStrategy(
                String name,
                String description,
                ScopeInfo scope,
                BuyPriorityInfo buyPriority,
                Map<String, List<RuleInfo>> rulesBySection
        ) {
            this.name = name;
            this.description = description;
            this.scope = scope;
            this.buyPriority = buyPriority;
            this.rulesBySection = rulesBySection;
        }

        @Getter
        @NoArgsConstructor
        @JsonIgnoreProperties(ignoreUnknown = true)
        @JsonInclude(JsonInclude.Include.NON_NULL)
        public static class ScopeInfo {
            private List<String> universeMarkets;
            private SectorScopeInfo sectorScope;

            @Builder
            public ScopeInfo(List<String> universeMarkets, SectorScopeInfo sectorScope) {
                this.universeMarkets = universeMarkets;
                this.sectorScope = sectorScope;
            }

            @Getter
            @NoArgsConstructor
            @JsonIgnoreProperties(ignoreUnknown = true)
            @JsonInclude(JsonInclude.Include.NON_NULL)
            public static class SectorScopeInfo {
                private List<String> majors;
                private List<MinorSectorInfo> minors;

                @Builder
                public SectorScopeInfo(List<String> majors, List<MinorSectorInfo> minors) {
                    this.majors = majors;
                    this.minors = minors;
                }

                @Getter
                @NoArgsConstructor
                @JsonIgnoreProperties(ignoreUnknown = true)
                @JsonInclude(JsonInclude.Include.NON_NULL)
                public static class MinorSectorInfo {
                    private String sectorMajor;
                    private String sectorMinor;

                    @Builder
                    public MinorSectorInfo(String sectorMajor, String sectorMinor) {
                        this.sectorMajor = sectorMajor;
                        this.sectorMinor = sectorMinor;
                    }
                }
            }
        }

        @Getter
        @NoArgsConstructor
        @JsonIgnoreProperties(ignoreUnknown = true)
        @JsonInclude(JsonInclude.Include.NON_NULL)
        public static class BuyPriorityInfo {
            private String primaryCode;
            private String primaryDirection;
            private String secondaryCode;
            private String secondaryDirection;

            @Builder
            public BuyPriorityInfo(String primaryCode, String primaryDirection, String secondaryCode, String secondaryDirection) {
                this.primaryCode = primaryCode;
                this.primaryDirection = primaryDirection;
                this.secondaryCode = secondaryCode;
                this.secondaryDirection = secondaryDirection;
            }
        }

        @Getter
        @NoArgsConstructor
        @JsonIgnoreProperties(ignoreUnknown = true)
        @JsonInclude(JsonInclude.Include.NON_NULL)
        public static class RuleInfo {
            private String section;
            private String expression;
            private boolean enabled;

            @Builder
            public RuleInfo(String section, String expression, boolean enabled) {
                this.section = section;
                this.expression = expression;
                this.enabled = enabled;
            }
        }
    }
}
