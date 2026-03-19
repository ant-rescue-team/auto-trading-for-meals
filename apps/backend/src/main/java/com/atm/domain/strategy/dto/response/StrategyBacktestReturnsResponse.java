package com.atm.domain.strategy.dto.response;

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
        private Double periodRt;
        private Double kospi;
        private Double kosdaq;
    }
}
