package com.atm.domain.trading.service;

import com.atm.domain.broker.dto.response.BrokerTradeResponse;
import com.atm.domain.broker.service.BrokerService;
import com.atm.domain.trading.entity.LiveTradingExecution;
import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.repository.LiveTradingExecutionRepository;
import com.atm.domain.trading.repository.LiveTradingOrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 주문 송신(SENT) 이후 체결 여부를 KIS 일별체결조회로 동기화한다.
 * <p>
 * 비동기 주문 전송 이후에도 최종 체결 상태(FILLED)를 안정적으로 반영하기 위한 보정 스케줄러다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LiveTradingOrderFillSyncService {

    private static final int SYNC_BATCH_SIZE = 100;
    private static final int LOOKBACK_DAYS = 3;

    private final LiveTradingOrderRepository orderRepository;
    private final LiveTradingExecutionRepository executionRepository;
    private final LiveTradingOrderQueueService orderQueueService;
    private final BrokerService brokerService;

    @Scheduled(fixedDelayString = "${trading.order-fill-sync.delay-ms:3000}")
    public void syncFilledOrders() {
        List<LiveTradingOrder> sentOrders = orderRepository.findByStatusOrderByLiveFirstSentAtAsc(
                LiveTradingOrder.STATUS_SENT,
                PageRequest.of(0, SYNC_BATCH_SIZE)
        );
        if (sentOrders.isEmpty()) {
            return;
        }

        Map<GroupKey, List<LiveTradingOrder>> grouped = sentOrders.stream()
                .collect(Collectors.groupingBy(
                        order -> new GroupKey(order.getUserId(), order.getTradingMode()),
                        LinkedHashMap::new,
                        Collectors.toList()
                ));

        for (Map.Entry<GroupKey, List<LiveTradingOrder>> entry : grouped.entrySet()) {
            GroupKey key = entry.getKey();
            List<LiveTradingOrder> orders = entry.getValue();
            syncGroup(key, orders);
        }
    }

    private void syncGroup(GroupKey key, List<LiveTradingOrder> orders) {
        List<String> orderNos = orders.stream()
                .map(LiveTradingOrder::getBrokerOrderNo)
                .filter(this::isNotBlank)
                .distinct()
                .toList();

        if (orderNos.isEmpty()) {
            return;
        }

        List<BrokerTradeResponse> trades;
        try {
            trades = brokerService.getTrades(
                    key.userId(),
                    key.tradingMode(),
                    LocalDate.now().minusDays(LOOKBACK_DAYS)
            );
        } catch (Exception e) {
            log.warn("[OrderFillSync] trade sync skipped - userId={}, mode={}, message={}",
                    key.userId(), key.tradingMode(), e.getMessage());
            return;
        }

        if (trades.isEmpty()) {
            return;
        }

        Map<String, BrokerTradeResponse> tradeByOrderNo = trades.stream()
                .filter(trade -> isNotBlank(trade.orderNo()))
                .collect(Collectors.toMap(
                        BrokerTradeResponse::orderNo,
                        trade -> trade,
                        (existing, ignored) -> existing
                ));

        Set<String> existingExecutionOrderNos = executionRepository
                .findByUserIdAndOrderNoIn(key.userId(), orderNos)
                .stream()
                .map(LiveTradingExecution::getOrderNo)
                .filter(this::isNotBlank)
                .collect(Collectors.toSet());

        List<Long> filledOrderIds = new ArrayList<>();

        for (LiveTradingOrder order : orders) {
            String orderNo = order.getBrokerOrderNo();
            if (!isNotBlank(orderNo)) {
                continue;
            }

            BrokerTradeResponse trade = tradeByOrderNo.get(orderNo);
            if (trade == null) {
                continue;
            }

            if (trade.quantity() < order.getQuantity()) {
                continue;
            }

            orderQueueService.markFilled(order.getId());
            filledOrderIds.add(order.getId());

            if (!existingExecutionOrderNos.contains(orderNo)) {
                long executedQty = Math.min(order.getQuantity(), trade.quantity());
                if (executedQty > 0) {
                    LiveTradingExecution execution = LiveTradingExecution.builder()
                            .sessionId(order.getSessionId())
                            .userId(order.getUserId())
                            .strategyId(order.getStrategyId())
                            .tradingMode(order.getTradingMode())
                            .symbolCode(order.getSymbolCode())
                            .symbolName(order.getSymbolName())
                            .side(order.getSide())
                            .quantity(executedQty)
                            .price(trade.price())
                            .pnlRate(trade.pnlRate())
                            .orderNo(orderNo)
                            .build();
                    executionRepository.save(execution);
                    existingExecutionOrderNos.add(orderNo);
                }
            }
        }

        if (!filledOrderIds.isEmpty()) {
            log.info("[OrderFillSync] filled sync complete - userId={}, mode={}, count={}",
                    key.userId(), key.tradingMode(), filledOrderIds.size());
        }
    }

    private boolean isNotBlank(String value) {
        return value != null && !value.isBlank();
    }

    private record GroupKey(Long userId, String tradingMode) {
    }
}
