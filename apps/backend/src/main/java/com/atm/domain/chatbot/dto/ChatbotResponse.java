package com.atm.domain.chatbot.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.Map;

@Getter
public class ChatbotResponse {

    private final String aiMessage;
    private final List<StrategyInfo> strategyList;

    // AI가 전략 추천 시 생성한 전략 JSON 구조 (null이면 추천 없음)
    // 프론트엔드는 이 값이 존재하면 [적용]/[취소] 카드 UI를 렌더링한다.
    private final RecommendedStrategy recommendedStrategy;

    @Builder
    private ChatbotResponse(String aiMessage, List<StrategyInfo> strategyList, RecommendedStrategy recommendedStrategy) {
        this.aiMessage = aiMessage;
        this.strategyList = strategyList;
        this.recommendedStrategy = recommendedStrategy;
    }

    public static ChatbotResponse of(String aiMessage, List<StrategyInfo> strategyList) {
        return ChatbotResponse.builder()
                .aiMessage(aiMessage)
                .strategyList(strategyList)
                .recommendedStrategy(null)
                .build();
    }

    public static ChatbotResponse withStrategy(String aiMessage, RecommendedStrategy recommendedStrategy) {
        return ChatbotResponse.builder()
                .aiMessage(aiMessage)
                .strategyList(null)
                .recommendedStrategy(recommendedStrategy)
                .build();
    }

    // ── 사용자 보유 전략 목록 (START 응답 시 사용) ──────────────────────────
    @Getter
    public static class StrategyInfo {
        private final Long id;
        private final String name;

        @Builder
        private StrategyInfo(Long id, String name) {
            this.id = id;
            this.name = name;
        }

        public static StrategyInfo of(Long id, String name) {
            return StrategyInfo.builder()
                    .id(id)
                    .name(name)
                    .build();
        }
    }

    // ── AI 추천 전략 구조 (TALK 응답 시 사용) ────────────────────────────────
    // StrategyWorkspacePayload.StrategyDraftPayload과 동일한 필드 구조를 따른다.
    @Getter
    public static class RecommendedStrategy {
        private final String name;
        private final String description;
        private final ScopeInfo scope;
        private final Map<String, List<RuleInfo>> rulesBySection;

        @Builder
        public RecommendedStrategy(
                String name,
                String description,
                ScopeInfo scope,
                Map<String, List<RuleInfo>> rulesBySection
        ) {
            this.name = name;
            this.description = description;
            this.scope = scope;
            this.rulesBySection = rulesBySection;
        }

        @Getter
        public static class ScopeInfo {
            private final List<String> universeMarkets;

            @Builder
            public ScopeInfo(List<String> universeMarkets) {
                this.universeMarkets = universeMarkets;
            }
        }

        @Getter
        public static class RuleInfo {
            private final String section;
            private final String expression;
            private final boolean enabled;

            @Builder
            public RuleInfo(String section, String expression, boolean enabled) {
                this.section = section;
                this.expression = expression;
                this.enabled = enabled;
            }
        }
    }
}
