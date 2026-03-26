package com.atm.domain.strategy.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
public class StrategyFilterDiagnosticsRequest {

    @NotNull(message = "strategyId는 필수입니다.")
    private Long strategyId;

    @NotNull(message = "asOfDate는 필수입니다.")
    private LocalDate asOfDate;
}
