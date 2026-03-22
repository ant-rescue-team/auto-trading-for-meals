package com.atm.domain.trading.dto.request;

import jakarta.validation.constraints.NotNull;

public record TradingStopRequest(
        @NotNull(message = "stopType은 필수입니다.")
        String stopType,  // MARKET | KEEP

        @NotNull(message = "tradingMode는 필수입니다.")
        String tradingMode  // PAPER | LIVE
) {}
