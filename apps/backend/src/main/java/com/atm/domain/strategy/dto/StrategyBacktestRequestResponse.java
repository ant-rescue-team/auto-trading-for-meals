package com.atm.domain.strategy.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class StrategyBacktestRequestResponse {
    private String requestId;
    private String strategyClientId;
    private String status;
    private String requestedAt;
}
