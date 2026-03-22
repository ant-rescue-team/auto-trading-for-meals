package com.atm.domain.strategy.dto.request;

import com.atm.domain.strategy.dto.StrategyRebalanceCycle;
import com.atm.domain.strategy.dto.StrategyBacktestRangeMode;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
public class StrategyBacktestRequest {

    @NotNull(message = "strategyId는 필수입니다.")
    private Long strategyId;

    @NotNull(message = "startDate는 필수입니다.")
    private LocalDate startDate;

    @NotNull(message = "feeRate는 필수입니다.")
    @DecimalMin(value = "0.0", message = "feeRate는 0 이상이어야 합니다.")
    private BigDecimal feeRate;

    @NotNull(message = "slippageRate는 필수입니다.")
    @DecimalMin(value = "0.0", message = "slippageRate는 0 이상이어야 합니다.")
    private BigDecimal slippageRate;

    @NotNull(message = "capital은 필수입니다.")
    @Positive(message = "capital은 0보다 커야 합니다.")
    private Long capital;

    @NotNull(message = "rebalanceCycle은 필수입니다.")
    private StrategyRebalanceCycle rebalanceCycle;

    @NotNull(message = "maxHoldings는 필수입니다.")
    @Positive(message = "maxHoldings는 0보다 커야 합니다.")
    @Max(value = 10, message = "maxHoldings는 10 이하여야 합니다.")
    private Integer maxHoldings;

    private StrategyBacktestRangeMode backtestRangeMode;
}
