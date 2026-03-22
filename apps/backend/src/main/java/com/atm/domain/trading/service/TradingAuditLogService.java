package com.atm.domain.trading.service;

import com.atm.domain.trading.dto.response.TradingAuditLogResponse;
import com.atm.domain.trading.entity.LiveTradingAuditLog;
import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.exception.TradingErrorCode;
import com.atm.domain.trading.repository.LiveTradingAuditLogRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TradingAuditLogService {

    private final LiveTradingAuditLogRepository liveTradingAuditLogRepository;

    @Transactional
    public void record(
            Long userId,
            Long sessionId,
            Long strategyId,
            String tradingMode,
            String action,
            String detail
    ) {
        LiveTradingAuditLog log = LiveTradingAuditLog.create(
                userId,
                sessionId,
                strategyId,
                tradingMode,
                action,
                detail
        );
        liveTradingAuditLogRepository.save(log);
    }

    public List<TradingAuditLogResponse> getRecentLogs(Long userId, String tradingMode, int limit) {
        int size = Math.max(1, Math.min(limit, 200));
        String mode = normalizeMode(tradingMode);

        List<LiveTradingAuditLog> logs = mode == null
                ? liveTradingAuditLogRepository.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, size))
                : liveTradingAuditLogRepository.findByUserIdAndTradingModeOrderByCreatedAtDesc(
                        userId,
                        mode,
                        PageRequest.of(0, size)
                );

        return logs.stream()
                .map(log -> new TradingAuditLogResponse(
                        log.getId(),
                        log.getUserId(),
                        log.getSessionId(),
                        log.getStrategyId(),
                        log.getTradingMode(),
                        log.getAction(),
                        log.getDetail(),
                        log.getCreatedAt()
                ))
                .toList();
    }

    private String normalizeMode(String tradingMode) {
        if (tradingMode == null || tradingMode.isBlank()) {
            return null;
        }
        String mode = tradingMode.trim().toUpperCase();
        if (!Objects.equals(mode, LiveTradingOrder.MODE_PAPER) && !Objects.equals(mode, LiveTradingOrder.MODE_LIVE)) {
            throw new BusinessException(TradingErrorCode.INVALID_TRADING_MODE);
        }
        return mode;
    }
}
