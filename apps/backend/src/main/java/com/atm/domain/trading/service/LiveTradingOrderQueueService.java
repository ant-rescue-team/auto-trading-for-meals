package com.atm.domain.trading.service;

import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.entity.LiveTradingSession;
import com.atm.domain.trading.exception.TradingErrorCode;
import com.atm.domain.trading.repository.LiveTradingOrderRepository;
import com.atm.domain.trading.repository.LiveTradingSessionRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;

/**
 * 자동매매 주문 큐 저장/조회 서비스.
 * <p>
 * - 실시간 주문(손절/강제청산): dispatchMode=REALTIME
 * - 장시작 일괄 주문(초기매수/리밸런싱): dispatchMode=BATCH_OPEN
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LiveTradingOrderQueueService {

    private static final String RATE_LIMIT_ERROR_CODE = "EGW00201";
    private static final String GATEWAY_ROUTING_ERROR_CODE = "EGW00202";
    private static final String IO_INTERRUPTED_ERROR_CODE = "KIS_IO_INTERRUPTED";
    private static final List<String> ACTIVE_SESSION_STATUSES = List.of("RUNNING", "PAUSED");
    private static final Set<String> SUPPORTED_TRADING_MODES = Set.of(
            LiveTradingOrder.MODE_PAPER,
            LiveTradingOrder.MODE_LIVE
    );
    private static final Set<String> TRANSIENT_GATEWAY_ERROR_CODES = Set.of(
            RATE_LIMIT_ERROR_CODE,
            GATEWAY_ROUTING_ERROR_CODE,
            IO_INTERRUPTED_ERROR_CODE
    );
    private final LiveTradingOrderRepository liveTradingOrderRepository;
    private final LiveTradingSessionRepository liveTradingSessionRepository;

    @Transactional
    public LiveTradingOrder enqueueOpeningBuy(
            Long sessionId,
            Long userId,
            Long strategyId,
            String tradingMode,
            Long symbolId,
            String symbolCode,
            String symbolName,
            long quantity,
            OffsetDateTime scheduledAt
    ) {
        LiveTradingOrder order = LiveTradingOrder.create(
                sessionId,
                userId,
                strategyId,
                tradingMode,
                symbolId,
                symbolCode,
                symbolName,
                LiveTradingOrder.SIDE_BUY,
                quantity,
                LiveTradingOrder.TYPE_OPENING_BUY,
                LiveTradingOrder.DISPATCH_BATCH_OPEN,
                100,
                scheduledAt
        );
        LiveTradingOrder saved = liveTradingOrderRepository.save(order);
        log.info("[OrderQueue] opening buy enqueued - orderId={}, userId={}, symbol={}",
                saved.getId(), userId, symbolCode);
        return saved;
    }

    @Transactional
    public LiveTradingOrder enqueueRebalanceBuy(
            Long sessionId,
            Long userId,
            Long strategyId,
            String tradingMode,
            Long symbolId,
            String symbolCode,
            String symbolName,
            long quantity,
            OffsetDateTime scheduledAt
    ) {
        LiveTradingOrder order = LiveTradingOrder.create(
                sessionId,
                userId,
                strategyId,
                tradingMode,
                symbolId,
                symbolCode,
                symbolName,
                LiveTradingOrder.SIDE_BUY,
                quantity,
                LiveTradingOrder.TYPE_REBALANCE_BUY,
                LiveTradingOrder.DISPATCH_BATCH_OPEN,
                120,
                scheduledAt
        );
        LiveTradingOrder saved = liveTradingOrderRepository.save(order);
        log.info("[OrderQueue] rebalance buy enqueued - orderId={}, userId={}, symbol={}",
                saved.getId(), userId, symbolCode);
        return saved;
    }

    @Transactional
    public LiveTradingOrder enqueueRebalanceSell(
            Long sessionId,
            Long userId,
            Long strategyId,
            String tradingMode,
            Long symbolId,
            String symbolCode,
            String symbolName,
            long quantity,
            OffsetDateTime scheduledAt
    ) {
        LiveTradingOrder order = LiveTradingOrder.create(
                sessionId,
                userId,
                strategyId,
                tradingMode,
                symbolId,
                symbolCode,
                symbolName,
                LiveTradingOrder.SIDE_SELL,
                quantity,
                LiveTradingOrder.TYPE_REBALANCE_SELL,
                LiveTradingOrder.DISPATCH_BATCH_OPEN,
                220,
                scheduledAt
        );
        LiveTradingOrder saved = liveTradingOrderRepository.save(order);
        log.info("[OrderQueue] rebalance sell enqueued - orderId={}, userId={}, symbol={}",
                saved.getId(), userId, symbolCode);
        return saved;
    }

    @Transactional
    public LiveTradingOrder enqueueStopLoss(
            Long sessionId,
            Long userId,
            Long strategyId,
            String tradingMode,
            Long symbolId,
            String symbolCode,
            String symbolName,
            long quantity
    ) {
        LiveTradingOrder order = LiveTradingOrder.create(
                sessionId,
                userId,
                strategyId,
                tradingMode,
                symbolId,
                symbolCode,
                symbolName,
                LiveTradingOrder.SIDE_SELL,
                quantity,
                LiveTradingOrder.TYPE_STOP_LOSS,
                LiveTradingOrder.DISPATCH_REALTIME,
                1000,
                null
        );
        LiveTradingOrder saved = liveTradingOrderRepository.save(order);
        log.info("[OrderQueue] stop-loss enqueued realtime - orderId={}, userId={}, symbol={}",
                saved.getId(), userId, symbolCode);
        return saved;
    }

    @Transactional
    public LiveTradingOrder enqueueForceLiquidation(
            Long sessionId,
            Long userId,
            Long strategyId,
            String tradingMode,
            Long symbolId,
            String symbolCode,
            String symbolName,
            long quantity
    ) {
        LiveTradingOrder order = LiveTradingOrder.create(
                sessionId,
                userId,
                strategyId,
                tradingMode,
                symbolId,
                symbolCode,
                symbolName,
                LiveTradingOrder.SIDE_SELL,
                quantity,
                LiveTradingOrder.TYPE_FORCE_LIQUIDATION,
                LiveTradingOrder.DISPATCH_REALTIME,
                950,
                null
        );
        LiveTradingOrder saved = liveTradingOrderRepository.save(order);
        log.info("[OrderQueue] force-liquidation enqueued realtime - orderId={}, userId={}, symbol={}",
                saved.getId(), userId, symbolCode);
        return saved;
    }

    /**
     * 디스패처가 즉시 집행할 주문을 가져와 QUEUED 로 전환한다.
     */
    @Transactional
    public List<LiveTradingOrder> claimPendingForDispatch(String dispatchMode, int limit) {
        List<LiveTradingOrder> targets = liveTradingOrderRepository.findPendingForDispatch(
                dispatchMode,
                OffsetDateTime.now(),
                PageRequest.of(0, Math.max(1, limit))
        );
        targets.forEach(LiveTradingOrder::markQueued);
        return targets;
    }

    @Transactional
    public void markDispatched(Long orderId, String brokerOrderNo) {
        LiveTradingOrder order = liveTradingOrderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.ORDER_NOT_FOUND));
        order.markSent(brokerOrderNo);
    }

    @Transactional
    public void markFilled(Long orderId) {
        LiveTradingOrder order = liveTradingOrderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.ORDER_NOT_FOUND));
        order.markFilled();
    }

    @Transactional
    public void markDispatchFailed(Long orderId, String errorCode, String reason) {
        LiveTradingOrder order = liveTradingOrderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.ORDER_NOT_FOUND));

        if (LiveTradingOrder.TYPE_FORCE_LIQUIDATION.equalsIgnoreCase(order.getOrderType())) {
            OffsetDateTime retryAt = OffsetDateTime.now().plusSeconds(
                    computeForceLiquidationRetryDelaySeconds(order, errorCode)
            );
            order.markDispatchDeferred(errorCode, reason, retryAt);
            log.warn("[OrderQueue] force-liquidation dispatch deferred - orderId={}, retry={}/{}, retryAt={}, reason={}",
                    order.getId(),
                    order.getRetryCount(),
                    order.getMaxRetry(),
                    order.getNextRetryAt(),
                    reason);
            return;
        }

        OffsetDateTime retryAt = order.canRetry()
                ? OffsetDateTime.now().plusSeconds(computeRetryDelaySeconds(order, errorCode))
                : null;
        order.markDispatchFailedWithRetry(errorCode, reason, retryAt);
        log.warn("[OrderQueue] dispatch failed - orderId={}, status={}, retry={}/{}, retryAt={}, reason={}",
                order.getId(),
                order.getStatus(),
                order.getRetryCount(),
                order.getMaxRetry(),
                order.getNextRetryAt(),
                reason);
    }

    @Transactional
    public void markCanceled(Long orderId, String reason) {
        LiveTradingOrder order = liveTradingOrderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.ORDER_NOT_FOUND));
        order.cancel(reason);
        log.info("[OrderQueue] order canceled - orderId={}, reason={}", orderId, reason);
    }

    @Transactional
    public int cancelPendingAndQueuedBySession(Long sessionId, String reason) {
        List<LiveTradingOrder> candidates = liveTradingOrderRepository.findBySessionIdAndStatusIn(
                sessionId,
                List.of(LiveTradingOrder.STATUS_PENDING, LiveTradingOrder.STATUS_QUEUED)
        );
        if (candidates.isEmpty()) {
            return 0;
        }

        candidates.forEach(order -> order.cancel(reason));
        log.info("[OrderQueue] session outstanding orders canceled - sessionId={}, count={}, reason={}",
                sessionId, candidates.size(), reason);
        return candidates.size();
    }

    @Transactional
    public int cancelPendingOpeningBuysBySession(Long sessionId, String reason) {
        List<LiveTradingOrder> candidates = liveTradingOrderRepository.findBySessionIdAndOrderTypeAndStatusIn(
                sessionId,
                LiveTradingOrder.TYPE_OPENING_BUY,
                List.of(LiveTradingOrder.STATUS_PENDING, LiveTradingOrder.STATUS_QUEUED)
        );
        if (candidates.isEmpty()) {
            return 0;
        }

        candidates.forEach(order -> order.cancel(reason));
        log.info("[OrderQueue] session opening-buy orders canceled - sessionId={}, count={}, reason={}",
                sessionId, candidates.size(), reason);
        return candidates.size();
    }

    @Transactional
    public int cancelPendingBatchOpenOrdersBySession(Long sessionId, String reason) {
        List<LiveTradingOrder> candidates = liveTradingOrderRepository.findBySessionIdAndDispatchModeAndStatusIn(
                sessionId,
                LiveTradingOrder.DISPATCH_BATCH_OPEN,
                List.of(LiveTradingOrder.STATUS_PENDING, LiveTradingOrder.STATUS_QUEUED)
        );
        if (candidates.isEmpty()) {
            return 0;
        }

        candidates.forEach(order -> order.cancel(reason));
        log.info("[OrderQueue] session batch-open orders canceled - sessionId={}, count={}, reason={}",
                sessionId, candidates.size(), reason);
        return candidates.size();
    }

    @Transactional
    public LiveTradingOrder retryFailedOrderNow(Long userId, Long orderId) {
        LiveTradingOrder order = liveTradingOrderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.ORDER_NOT_FOUND));
        if (!order.getUserId().equals(userId)) {
            throw new BusinessException(TradingErrorCode.ORDER_NOT_FOUND);
        }
        try {
            order.retryNow();
            log.info("[OrderQueue] manual retry scheduled - orderId={}, userId={}, retry={}/{}",
                    order.getId(), userId, order.getRetryCount(), order.getMaxRetry());
            return order;
        } catch (IllegalStateException e) {
            throw new BusinessException(TradingErrorCode.ORDER_RETRY_NOT_ALLOWED);
        }
    }

    @Transactional
    public LiveTradingOrder executeScheduledOpeningBuyNow(Long userId, Long orderId) {
        LiveTradingOrder order = liveTradingOrderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.ORDER_NOT_FOUND));
        if (!order.getUserId().equals(userId)) {
            throw new BusinessException(TradingErrorCode.ORDER_NOT_FOUND);
        }

        try {
            order.executeNow();
            log.info("[OrderQueue] execute-now scheduled - orderId={}, userId={}, orderType={}, scheduledAt={}",
                    order.getId(),
                    userId,
                    order.getOrderType(),
                    order.getScheduledAt());
            return order;
        } catch (IllegalStateException e) {
            throw new BusinessException(TradingErrorCode.ORDER_RETRY_NOT_ALLOWED);
        }
    }

    @Transactional
    public int executeAllScheduledOpeningBuysNow(Long userId, String tradingMode) {
        String normalizedMode = normalizeTradingMode(tradingMode);
        LiveTradingSession activeSession = liveTradingSessionRepository
                .findFirstByUserIdAndTradingModeAndStatusIn(userId, normalizedMode, ACTIVE_SESSION_STATUSES)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.SESSION_NOT_FOUND));

        OffsetDateTime now = OffsetDateTime.now();
        List<LiveTradingOrder> candidates = liveTradingOrderRepository.findBySessionIdAndOrderTypeAndStatusIn(
                activeSession.getId(),
                LiveTradingOrder.TYPE_OPENING_BUY,
                List.of(LiveTradingOrder.STATUS_PENDING)
        );

        int updated = 0;
        for (LiveTradingOrder order : candidates) {
            OffsetDateTime scheduledAt = order.getScheduledAt();
            if (scheduledAt == null || !scheduledAt.isAfter(now)) {
                continue;
            }
            order.executeNow();
            updated++;
        }

        log.info("[OrderQueue] execute-now batch completed - userId={}, mode={}, sessionId={}, requested={}, updated={}",
                userId,
                normalizedMode,
                activeSession.getId(),
                candidates.size(),
                updated);
        return updated;
    }

    private String normalizeTradingMode(String tradingMode) {
        if (tradingMode == null || tradingMode.isBlank()) {
            throw new BusinessException(TradingErrorCode.INVALID_TRADING_MODE);
        }
        String normalized = tradingMode.trim().toUpperCase();
        if (!SUPPORTED_TRADING_MODES.contains(normalized)) {
            throw new BusinessException(TradingErrorCode.INVALID_TRADING_MODE);
        }
        return normalized;
    }

    private long computeRetryDelaySeconds(LiveTradingOrder order, String errorCode) {
        int retryCount = order.getRetryCount() == null ? 0 : order.getRetryCount();
        if (isGatewayRoutingError(errorCode)) {
            long gatewayDelay = 5L * (1L << Math.min(5, retryCount)); // 5,10,20,40,80...
            return Math.min(120L, gatewayDelay);
        }
        if (isTransientGatewayError(errorCode)) {
            long transientDelay = 1L << Math.min(5, retryCount); // 1,2,4,8,16,32
            return Math.min(30L, transientDelay);
        }
        long delay = 5L * (1L << Math.min(6, retryCount));
        return Math.min(300L, delay);
    }

    private long computeForceLiquidationRetryDelaySeconds(LiveTradingOrder order, String errorCode) {
        int retryCount = order.getRetryCount() == null ? 0 : order.getRetryCount();
        if (isGatewayRoutingError(errorCode)) {
            long delay = 3L * (1L << Math.min(4, retryCount)); // 3,6,12,24,48...
            return Math.min(90L, delay);
        }
        if (isTransientGatewayError(errorCode)) {
            long delay = 1L << Math.min(5, retryCount); // 1,2,4,8,16,32
            return Math.min(60L, delay);
        }
        long delay = 5L * (1L << Math.min(5, retryCount)); // 5,10,20,40,80,160
        return Math.min(120L, delay);
    }

    private boolean isTransientGatewayError(String errorCode) {
        return errorCode != null && TRANSIENT_GATEWAY_ERROR_CODES.contains(errorCode.trim().toUpperCase());
    }

    private boolean isGatewayRoutingError(String errorCode) {
        return errorCode != null && GATEWAY_ROUTING_ERROR_CODE.equalsIgnoreCase(errorCode.trim());
    }
}
