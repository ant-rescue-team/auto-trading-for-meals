package com.atm.domain.strategy.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class StrategyBacktestReturnsResponse {

    private List<ReturnItem> returns;

    @Getter
    @Builder
    public static class ReturnItem {
        private String date;
        private Long asset;
        private Double rt;
        private Double dayRt;
        private Double market1;
        private Double market2;
    }
}
