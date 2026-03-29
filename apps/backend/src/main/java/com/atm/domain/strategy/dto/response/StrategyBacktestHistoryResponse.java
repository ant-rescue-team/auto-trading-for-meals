package com.atm.domain.strategy.dto.response;

public record StrategyBacktestHistoryResponse(
        Long strategyId,
        String backtestId,
        String status,
        String requestedAt,
        String startedAt,
        String finishedAt,
        Long elapsedMs,
        String startDate,
        String endDate,
        Long capital,
        Double feeRate,
        Double slippageRate,
        String rebalanceCycle,
        Integer maxHoldings,
        Double cagr,
        Double mdd,
        Double winRate
) {
}
