package com.atm.domain.strategy.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class StrategyBacktestRequest {

    @NotBlank(message = "strategyClientId는 필수입니다.")
    private String strategyClientId;

    @NotBlank(message = "startDate는 필수입니다.")
    private String startDate;

    @NotBlank(message = "endDate는 필수입니다.")
    private String endDate;

    @NotBlank(message = "fee는 필수입니다.")
    private String fee;

    @NotBlank(message = "slippage는 필수입니다.")
    private String slippage;

    @NotBlank(message = "capital은 필수입니다.")
    private String capital;

    @NotBlank(message = "rebalanceCycle은 필수입니다.")
    private String rebalanceCycle;

    @NotBlank(message = "maxHoldings는 필수입니다.")
    private String maxHoldings;
}
