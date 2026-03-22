package com.atm.domain.trading.dto.response;

import java.time.OffsetDateTime;

public record TradingExecutionActivityResponse(
        Long executionId,
        Long sessionId,
        Long strategyId,
        String tradingMode,
        String symbolCode,
        String symbolName,
        String side,
        Long quantity,
        Long price,
        Long amount,
        Double pnlRate,
        String orderNo,
        OffsetDateTime executedAt
) {
}
