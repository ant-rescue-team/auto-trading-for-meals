package com.atm.domain.trading.service;

import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.repository.LiveTradingSessionRepository;
import com.atm.integration.kis.client.KisOrderClient;
import com.atm.integration.kis.dto.request.KisOrderRequest;
import com.atm.integration.kis.exception.KisApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 주문 큐(PENDING/재시도)를 주기적으로 집행한다.
 * <p>
 * - REALTIME: 손절/강제청산 등 즉시성 주문
 * - BATCH_OPEN: 장시작 일괄 주문
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LiveTradingOrderDispatchService {

    private static final int REALTIME_BATCH_SIZE = 20;
    private static final int BATCH_OPEN_BATCH_SIZE = 30;

    private final LiveTradingOrderQueueService orderQueueService;
    private final KisOrderClient kisOrderClient;
    private final LiveTradingSessionRepository liveTradingSessionRepository;

    @Scheduled(fixedDelayString = "${trading.order-dispatch.realtime-delay-ms:500}")
    public void dispatchRealtimeOrders() {
        dispatch(LiveTradingOrder.DISPATCH_REALTIME, REALTIME_BATCH_SIZE);
    }

    @Scheduled(fixedDelayString = "${trading.order-dispatch.batch-open-delay-ms:1000}")
    public void dispatchBatchOpenOrders() {
        dispatch(LiveTradingOrder.DISPATCH_BATCH_OPEN, BATCH_OPEN_BATCH_SIZE);
    }

    private void dispatch(String dispatchMode, int limit) {
        List<LiveTradingOrder> targets = orderQueueService.claimPendingForDispatch(dispatchMode, limit);
        if (targets.isEmpty()) {
            return;
        }

        Map<Long, Boolean> sessionRunningCache = new HashMap<>();
        for (LiveTradingOrder order : targets) {
            if (!isSessionRunning(order, sessionRunningCache)) {
                orderQueueService.markCanceled(order.getId(), "세션 정지/일시정지 상태");
                continue;
            }
            try {
                String brokerOrderNo = kisOrderClient.placeOrder(
                        order.getUserId(),
                        KisOrderRequest.builder()
                                .tradingMode(order.getTradingMode())
                                .symbol(order.getSymbolCode())
                                .side(order.getSide())
                                .quantity(order.getQuantity())
                                .price(0L) // 현재는 시장가 우선 집행
                                .build()
                );
                orderQueueService.markDispatched(order.getId(), brokerOrderNo);
                log.info("[OrderDispatch] sent - orderId={}, dispatchMode={}, brokerOrderNo={}",
                        order.getId(), dispatchMode, brokerOrderNo);
            } catch (KisApiException e) {
                orderQueueService.markDispatchFailed(
                        order.getId(),
                        e.getMsgCd(),
                        trimReason(e.getMessage())
                );
            } catch (Exception e) {
                orderQueueService.markDispatchFailed(
                        order.getId(),
                        "DISPATCH_ERROR",
                        trimReason(e.getMessage())
                );
            }
        }
    }

    private boolean isSessionRunning(LiveTradingOrder order, Map<Long, Boolean> sessionRunningCache) {
        Long sessionId = order.getSessionId();
        if (sessionId == null) {
            return false;
        }

        Boolean cached = sessionRunningCache.get(sessionId);
        if (cached != null) {
            return cached;
        }

        boolean running = liveTradingSessionRepository.findById(sessionId)
                .map(session -> session.isRunning()
                        && session.getUserId().equals(order.getUserId())
                        && session.getStrategyId().equals(order.getStrategyId())
                        && session.getTradingMode().equalsIgnoreCase(order.getTradingMode()))
                .orElse(false);
        sessionRunningCache.put(sessionId, running);
        return running;
    }

    private String trimReason(String reason) {
        if (reason == null || reason.isBlank()) {
            return "주문 전송 실패";
        }
        return reason.length() > 500 ? reason.substring(0, 500) : reason;
    }
}
