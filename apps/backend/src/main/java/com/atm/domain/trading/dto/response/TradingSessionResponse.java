package com.atm.domain.trading.dto.response;

import com.atm.domain.trading.entity.LiveTradingSession;

import java.time.OffsetDateTime;

public record TradingSessionResponse(
        Long            sessionId,
        Long            strategyId,
        String          tradingMode,
        String          status,      // RUNNING | PAUSED | STOPPED
        OffsetDateTime  startedAt,
        OffsetDateTime  stoppedAt
) {
    public static TradingSessionResponse from(LiveTradingSession session) {
        return new TradingSessionResponse(
                session.getId(),
                session.getStrategyId(),
                session.getTradingMode(),
                session.getStatus(),
                session.getStartedAt(),
                session.getStoppedAt()
        );
    }
}