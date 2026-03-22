package com.atm.domain.trading.service;

import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.exception.TradingErrorCode;
import com.atm.domain.trading.repository.LiveTradingOrderRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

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

    private final LiveTradingOrderRepository liveTradingOrderRepository;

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

        OffsetDateTime retryAt = order.canRetry() ? OffsetDateTime.now().plusSeconds(computeRetryDelaySeconds(order)) : null;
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

    private long computeRetryDelaySeconds(LiveTradingOrder order) {
        int retryCount = order.getRetryCount() == null ? 0 : order.getRetryCount();
        long delay = 5L * (1L << Math.min(6, retryCount));
        return Math.min(300L, delay);
    }
}
