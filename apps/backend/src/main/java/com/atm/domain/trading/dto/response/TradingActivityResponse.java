package com.atm.domain.trading.dto.response;

import java.util.List;

public record TradingActivityResponse(
        List<TradingOrderActivityResponse> orders,
        List<TradingExecutionActivityResponse> executions
) {
}
