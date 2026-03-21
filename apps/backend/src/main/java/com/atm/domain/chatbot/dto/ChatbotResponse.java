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

            @Builder
            public ScopeInfo(List<String> universeMarkets) {
                this.universeMarkets = universeMarkets;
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
            private String id;
            private List<String> parameters;
            private boolean enabled;

            @Builder
            public RuleInfo(String section, String id, List<String> parameters, boolean enabled) {
                this.section = section;
                this.id = id;
                this.parameters = parameters;
                this.enabled = enabled;
            }
        }
    }
}
