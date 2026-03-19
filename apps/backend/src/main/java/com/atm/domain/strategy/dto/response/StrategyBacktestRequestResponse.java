package com.atm.domain.strategy.dto.response;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class StrategyBacktestRequestResponse {
    private String requestId;
    private Long strategyId;
    private String status;
    private Boolean reused;
    private String requestedAt;
    private String startedAt;
    private String finishedAt;
    private Long elapsedMs;
}
