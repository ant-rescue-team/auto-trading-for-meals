package com.atm.domain.strategy.dto.response;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class StrategyBacktestProgressResponse {
    private String backtestId;
    private String status;
    private String message;
    private String startDate;
    private String endDate;
    private String currentDate;
    private Integer processedTradingDays;
    private Integer totalTradingDays;
    private Integer progressPercent;
    private String updatedAt;
}

