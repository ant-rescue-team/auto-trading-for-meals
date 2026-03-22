package com.atm.domain.strategy.dto.response;

public record StrategyLatestBacktestSummaryResponse(
        Long strategyId,
        String backtestId,
        String requestedAt,
        String finishedAt,
        Double cagr,
        Double mdd,
        Double winRate
) {
}
