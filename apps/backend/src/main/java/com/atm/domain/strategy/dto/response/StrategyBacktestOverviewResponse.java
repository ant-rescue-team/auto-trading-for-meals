package com.atm.domain.strategy.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class StrategyBacktestOverviewResponse {

    private String status;
    private String requestedAt;
    private String finishedAt;
    private Summary summary;
    private List<StockItem> stocks;

    @Getter
    @Builder
    public static class Summary {
        private Double dailyAvgReturn;
        private Double totalReturn;
        private Double cagr;
        private Double mdd;
        private Double winRate;
        private Long principal;
        private Long profit;
        private Long totalAsset;
    }

    @Getter
    @Builder
    public static class StockItem {
        private Long symbolId;
        private String code;
        private String name;
    }
}
