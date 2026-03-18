package com.atm.domain.strategy.dto;

import lombok.Builder;
import lombok.Value;

import java.math.BigDecimal;
import java.time.LocalDate;

@Value
@Builder
public class StrategyBacktestRunRequest {
    Long strategyId;
    LocalDate startDate;
    BigDecimal feeRate;
    BigDecimal slippageRate;
    Long capital;
    StrategyRebalanceCycle rebalanceCycle;
    Integer maxHoldings;
}
