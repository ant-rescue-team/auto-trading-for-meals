package com.atm.domain.trading.dto.response;

import java.time.OffsetDateTime;

public record TradingOrderActivityResponse(
        Long orderId,
        Long sessionId,
        Long strategyId,
        String tradingMode,
        String symbolCode,
        String symbolName,
        String side,
        Long quantity,
        Long filledQuantity,
        Long avgFillPrice,
        String orderType,
        String dispatchMode,
        Integer priority,
        String status,
        Integer retryCount,
        Integer maxRetry,
        OffsetDateTime scheduledAt,
        OffsetDateTime requestedAt,
        OffsetDateTime queuedAt,
        OffsetDateTime sentAt,
        OffsetDateTime filledAt,
        OffsetDateTime failedAt,
        OffsetDateTime nextRetryAt,
        String brokerOrderNo,
        String lastErrorCode,
        String failReason
) {
}
