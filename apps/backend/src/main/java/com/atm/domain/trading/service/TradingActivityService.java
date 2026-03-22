package com.atm.domain.trading.service;

import com.atm.domain.trading.dto.response.TradingActivityResponse;
import com.atm.domain.trading.dto.response.TradingExecutionActivityResponse;
import com.atm.domain.trading.dto.response.TradingOrderActivityResponse;
import com.atm.domain.trading.entity.LiveTradingExecution;
import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.exception.TradingErrorCode;
import com.atm.domain.trading.repository.LiveTradingExecutionRepository;
import com.atm.domain.trading.repository.LiveTradingOrderRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TradingActivityService {

    private final LiveTradingOrderRepository liveTradingOrderRepository;
    private final LiveTradingExecutionRepository liveTradingExecutionRepository;

    public TradingActivityResponse getRecentActivity(Long userId, String tradingMode, int limit) {
        int size = Math.max(1, Math.min(limit, 200));
        String mode = normalizeMode(tradingMode);

        List<LiveTradingOrder> orders = mode == null
                ? liveTradingOrderRepository.findByUserIdOrderByRequestedAtDesc(userId, PageRequest.of(0, size))
                : liveTradingOrderRepository.findByUserIdAndTradingModeOrderByRequestedAtDesc(userId, mode, PageRequest.of(0, size));

        List<LiveTradingExecution> executions = mode == null
                ? liveTradingExecutionRepository.findByUserIdOrderByExecutedAtDesc(userId, PageRequest.of(0, size))
                : liveTradingExecutionRepository.findByUserIdAndTradingModeOrderByExecutedAtDesc(userId, mode, PageRequest.of(0, size));

        Map<String, FillStats> fillByOrderNo = aggregateFillStats(executions);

        List<TradingOrderActivityResponse> orderRows = orders.stream()
                .map(order -> toOrderResponse(order, fillByOrderNo.get(order.getBrokerOrderNo())))
                .toList();

        List<TradingExecutionActivityResponse> executionRows = executions.stream()
                .map(this::toExecutionResponse)
                .toList();

        return new TradingActivityResponse(orderRows, executionRows);
    }

    private TradingOrderActivityResponse toOrderResponse(LiveTradingOrder order, FillStats fillStats) {
        long filledQty = fillStats != null
                ? fillStats.filledQuantity()
                : (LiveTradingOrder.STATUS_FILLED.equals(order.getStatus()) ? order.getQuantity() : 0L);
        Long avgFillPrice = fillStats != null && fillStats.filledQuantity() > 0
                ? Math.round((double) fillStats.filledAmount() / fillStats.filledQuantity())
                : null;

        return new TradingOrderActivityResponse(
                order.getId(),
                order.getSessionId(),
                order.getStrategyId(),
                order.getTradingMode(),
                order.getSymbolCode(),
                order.getSymbolName(),
                order.getSide(),
                order.getQuantity(),
                filledQty,
                avgFillPrice,
                order.getOrderType(),
                order.getDispatchMode(),
                order.getPriority(),
                order.getStatus(),
                order.getRetryCount(),
                order.getMaxRetry(),
                order.getScheduledAt(),
                order.getRequestedAt(),
                order.getQueuedAt(),
                order.getSentAt(),
                order.getFilledAt(),
                order.getFailedAt(),
                order.getNextRetryAt(),
                order.getBrokerOrderNo(),
                order.getLastErrorCode(),
                order.getFailReason()
        );
    }

    private TradingExecutionActivityResponse toExecutionResponse(LiveTradingExecution execution) {
        return new TradingExecutionActivityResponse(
                execution.getId(),
                execution.getSessionId(),
                execution.getStrategyId(),
                execution.getTradingMode(),
                execution.getSymbolCode(),
                execution.getSymbolName(),
                execution.getSide(),
                execution.getQuantity(),
                execution.getPrice(),
                execution.getAmount(),
                execution.getPnlRate(),
                execution.getOrderNo(),
                execution.getExecutedAt()
        );
    }

    private Map<String, FillStats> aggregateFillStats(List<LiveTradingExecution> executions) {
        Map<String, FillStats> stats = new HashMap<>();
        for (LiveTradingExecution execution : executions) {
            if (execution.getOrderNo() == null || execution.getOrderNo().isBlank()) {
                continue;
            }
            FillStats existing = stats.get(execution.getOrderNo());
            if (existing == null) {
                stats.put(execution.getOrderNo(), new FillStats(execution.getQuantity(), execution.getAmount()));
            } else {
                stats.put(
                        execution.getOrderNo(),
                        new FillStats(
                                existing.filledQuantity() + execution.getQuantity(),
                                existing.filledAmount() + execution.getAmount()
                        )
                );
            }
        }
        return stats;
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

    private record FillStats(long filledQuantity, long filledAmount) {
    }
}
