package com.atm.domain.chatbot.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
public class ChatbotResponse {

    private final String aiMessage;
    private final List<StrategyInfo> strategyList;

    @Builder
    private ChatbotResponse(String aiMessage, List<StrategyInfo> strategyList) {
        this.aiMessage = aiMessage;
        this.strategyList = strategyList;
    }

    public static ChatbotResponse of(String aiMessage, List<StrategyInfo> strategyList) {
        return ChatbotResponse.builder()
                .aiMessage(aiMessage)
                .strategyList(strategyList)
                .build();
    }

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
}
