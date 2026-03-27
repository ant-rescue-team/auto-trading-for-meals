package com.atm.domain.trading.service;

import com.atm.domain.trading.entity.LiveTradingAuditLog;
import com.atm.domain.trading.entity.LiveTradingSession;
import com.atm.domain.trading.repository.LiveTradingSessionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class LiveTradingBrokerDisconnectService {

    private static final List<String> ACTIVE_STATUSES = List.of("RUNNING", "PAUSED");
    private static final String BROKER_DISCONNECT_CANCEL_REASON = "브로커 API 키 연동 해제로 미전송 주문 취소";

    private final LiveTradingSessionRepository sessionRepository;
    private final LiveTradingOrderQueueService orderQueueService;
    private final TradingAuditLogService tradingAuditLogService;

    @Transactional
    public void stopActiveSessionByBrokerDisconnect(Long userId, String tradingMode) {
        sessionRepository
                .findFirstByUserIdAndTradingModeAndStatusIn(userId, tradingMode, ACTIVE_STATUSES)
                .ifPresent(session -> stopSession(session, userId, tradingMode));
    }

    private void stopSession(LiveTradingSession session, Long userId, String tradingMode) {
        session.stop("KEEP");
        int canceledCount = orderQueueService.cancelPendingAndQueuedBySession(
                session.getId(),
                BROKER_DISCONNECT_CANCEL_REASON
        );

        tradingAuditLogService.record(
                userId,
                session.getId(),
                session.getStrategyId(),
                tradingMode,
                LiveTradingAuditLog.ACTION_STOP,
                "브로커 API 키 연동 해제로 자동매매 중단 (KEEP, 취소 주문 " + canceledCount + "건)"
        );

        log.info("[Trading] 브로커 연동 해제로 자동매매 중단 - userId={}, sessionId={}, mode={}, canceled={}",
                userId, session.getId(), tradingMode, canceledCount);
    }
}
