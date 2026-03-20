package com.atm.domain.trading.dto.request;

import jakarta.validation.constraints.NotNull;

public record TradingStartRequest(
        @NotNull(message = "strategyId는 필수입니다.")
        Long strategyId,

        @NotNull(message = "tradingMode는 필수입니다.")
        String tradingMode  // PAPER | LIVE
) {}