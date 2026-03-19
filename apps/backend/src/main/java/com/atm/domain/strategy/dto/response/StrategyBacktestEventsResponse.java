package com.atm.domain.strategy.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class StrategyBacktestEventsResponse {

    private List<EventItem> events;

    @Getter
    @Builder
    public static class EventItem {
        private String eventDate;
        private String eventType;
        private String triggerCode;
        private String triggerName;
        private Long cash;
        private Long totalAsset;
        private List<PositionItem> positions;
    }

    @Getter
    @Builder
    public static class PositionItem {
        private Long symbolId;
        private String code;
        private String name;
        private Long quantity;
        private Double avgBuyPrice;
        private Double closePrice;
        private Long marketValue;
        private Double weight;
    }
}
