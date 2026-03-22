package com.atm.domain.trading.dto.response;

import java.time.OffsetDateTime;

public record TradingAuditLogResponse(
        Long auditLogId,
        Long userId,
        Long sessionId,
        Long strategyId,
        String tradingMode,
        String action,
        String detail,
        OffsetDateTime createdAt
) {
}
