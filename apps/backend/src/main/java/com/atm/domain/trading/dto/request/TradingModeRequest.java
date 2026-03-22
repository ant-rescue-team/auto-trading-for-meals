package com.atm.domain.trading.dto.request;

import jakarta.validation.constraints.NotNull;

public record TradingModeRequest(
        @NotNull(message = "tradingMode는 필수입니다.")
        String tradingMode
) {
}
