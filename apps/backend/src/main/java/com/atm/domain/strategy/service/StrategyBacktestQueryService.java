package com.atm.domain.strategy.service;

import com.atm.domain.strategy.dto.response.StrategyBacktestEventsResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestHistoryResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestOverviewResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestReturnsResponse;
import com.atm.domain.strategy.dto.response.StrategyLatestBacktestSummaryResponse;
import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.entity.StrategyBacktestEvent;
import com.atm.domain.strategy.entity.StrategyBacktestEventPosition;
import com.atm.domain.strategy.entity.StrategyBacktestReturn;
import com.atm.domain.strategy.repository.StrategyBacktestEventPositionRepository;
import com.atm.domain.strategy.repository.StrategyBacktestEventRepository;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.strategy.repository.StrategyBacktestRepository;
import com.atm.domain.strategy.repository.StrategyBacktestReturnRepository;
import com.atm.domain.strategy.repository.StrategyBacktestStockRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class StrategyBacktestQueryService {

    private final StrategyBacktestRepository strategyBacktestRepository;
    private final StrategyBacktestEventRepository strategyBacktestEventRepository;
    private final StrategyBacktestEventPositionRepository strategyBacktestEventPositionRepository;
    private final StrategyBacktestStockRepository strategyBacktestStockRepository;
    private final StrategyBacktestReturnRepository strategyBacktestReturnRepository;

    public StrategyBacktestOverviewResponse getOverview(String backtestId) {
        StrategyBacktest backtest = getBacktest(backtestId);
        return StrategyBacktestOverviewResponse.builder()
                .status(backtest.getStatus())
                .requestedAt(backtest.getRequestedAt() != null ? backtest.getRequestedAt().toString() : null)
                .finishedAt(backtest.getFinishedAt() != null ? backtest.getFinishedAt().toString() : null)
                .summary(StrategyBacktestOverviewResponse.Summary.builder()
                        .dailyAvgReturn(orZero(backtest.getDailyAvgReturn()))
                        .totalReturn(orZero(backtest.getTotalReturn()))
                        .cagr(orZero(backtest.getCagr()))
                        .mdd(orZero(backtest.getMdd()))
                        .winRate(orZero(backtest.getWinRate()))
                        .principal(orZero(backtest.getPrincipal()))
                        .profit(orZero(backtest.getProfit()))
                        .totalAsset(orZero(backtest.getTotalAsset()))
                        .build())
                .stocks(strategyBacktestStockRepository.findByBacktestOrderByCodeAsc(backtest).stream()
                        .map(stock -> StrategyBacktestOverviewResponse.StockItem.builder()
                                .symbolId(stock.getSymbolId())
                                .code(stock.getCode())
                                .name(stock.getName())
                                .build())
                        .toList())
                .build();
    }

    public List<StrategyLatestBacktestSummaryResponse> getLatestSummaries(Long userId, List<Long> strategyIds) {
        if (userId == null || strategyIds == null || strategyIds.isEmpty()) {
            return List.of();
        }

        List<StrategyLatestBacktestSummaryResponse> summaries = new ArrayList<>();
        for (Long strategyId : strategyIds.stream().distinct().toList()) {
            if (strategyId == null) {
                continue;
            }

            strategyBacktestRepository
                    .findTopByUserIdAndStrategyDraftIdAndStatusOrderByRequestedAtDesc(userId, strategyId, "COMPLETED")
                    .ifPresent(backtest -> summaries.add(new StrategyLatestBacktestSummaryResponse(
                            strategyId,
                            backtest.getPublicId(),
                            backtest.getRequestedAt() != null ? backtest.getRequestedAt().toString() : null,
                            backtest.getFinishedAt() != null ? backtest.getFinishedAt().toString() : null,
                            backtest.getCagr(),
                            backtest.getMdd(),
                            backtest.getWinRate()
                    )));
        }
        return summaries;
    }

    public List<StrategyBacktestHistoryResponse> getHistory(Long userId, Long strategyId, int limit) {
        if (userId == null || strategyId == null) {
            return List.of();
        }
        int safeLimit = Math.max(1, Math.min(limit, 50));
        return strategyBacktestRepository
                .findByUserIdAndStrategyDraftIdOrderByRequestedAtDesc(
                        userId,
                        strategyId,
                        PageRequest.of(0, safeLimit)
                )
                .stream()
                .map(backtest -> {
                    Long elapsedMs = null;
                    if (backtest.getRequestedAt() != null && backtest.getFinishedAt() != null) {
                        elapsedMs = Duration.between(backtest.getRequestedAt(), backtest.getFinishedAt()).toMillis();
                    }
                    return new StrategyBacktestHistoryResponse(
                            strategyId,
                            backtest.getPublicId(),
                            backtest.getStatus(),
                            backtest.getRequestedAt() != null ? backtest.getRequestedAt().toString() : null,
                            backtest.getRequestedAt() != null ? backtest.getRequestedAt().toString() : null,
                            backtest.getFinishedAt() != null ? backtest.getFinishedAt().toString() : null,
                            elapsedMs,
                            backtest.getStartDate() != null ? backtest.getStartDate().toString() : null,
                            backtest.getEndDate() != null ? backtest.getEndDate().toString() : null,
                            backtest.getCapital(),
                            backtest.getFeeRate(),
                            backtest.getSlippageRate(),
                            backtest.getRebalanceCycle(),
                            backtest.getMaxHoldings(),
                            backtest.getCagr(),
                            backtest.getMdd(),
                            backtest.getWinRate()
                    );
                })
                .toList();
    }

    public StrategyBacktestReturnsResponse getReturns(String backtestId, LocalDate from, LocalDate to) {
        StrategyBacktest backtest = getBacktest(backtestId);
        List<StrategyBacktestReturn> raw = getReturns(backtest, from, to);
        List<StrategyBacktestReturnsResponse.ReturnItem> filtered = raw.stream()
                .map(item -> StrategyBacktestReturnsResponse.ReturnItem.builder()
                        .date(item.getTradeDate().toString())
                        .asset(item.getAsset())
                        .rt(item.getRt())
                        .periodRt(item.getPeriodRt())
                        .kospi(item.getKospi())
                        .kosdaq(item.getKosdaq())
                        .build())
                .toList();

        return StrategyBacktestReturnsResponse.builder()
                .returns(filtered)
                .build();
    }

    public StrategyBacktestEventsResponse getEvents(String backtestId) {
        StrategyBacktest backtest = getBacktest(backtestId);
        List<StrategyBacktestEvent> events = strategyBacktestEventRepository.findByBacktestOrderByEventDateAscIdAsc(backtest);
        List<StrategyBacktestEventPosition> positions = events.isEmpty()
                ? List.of()
                : strategyBacktestEventPositionRepository.findByEventInOrderByEventIdAscCodeAsc(events);

        Map<Long, List<StrategyBacktestEventsResponse.PositionItem>> positionsByEventId = new LinkedHashMap<>();
        for (StrategyBacktestEventPosition position : positions) {
            positionsByEventId.computeIfAbsent(position.getEvent().getId(), ignored -> new java.util.ArrayList<>())
                    .add(StrategyBacktestEventsResponse.PositionItem.builder()
                            .symbolId(position.getSymbolId())
                            .code(position.getCode())
                            .name(position.getName())
                            .quantity(position.getQuantity())
                            .avgBuyPrice(position.getAvgBuyPrice())
                            .closePrice(position.getClosePrice())
                            .marketValue(position.getMarketValue())
                            .weight(position.getWeight())
                            .build());
        }

        return StrategyBacktestEventsResponse.builder()
                .events(events.stream()
                        .map(event -> StrategyBacktestEventsResponse.EventItem.builder()
                                .eventDate(event.getEventDate().toString())
                                .eventType(event.getEventType())
                                .triggerCode(event.getTriggerCode())
                                .triggerName(event.getTriggerName())
                                .cash(event.getCash())
                                .totalAsset(event.getTotalAsset())
                                .positions(positionsByEventId.getOrDefault(event.getId(), List.of()))
                                .build())
                        .toList())
                .build();
    }

    private StrategyBacktest getBacktest(String backtestId) {
        return strategyBacktestRepository.findByPublicId(backtestId)
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.BACKTEST_NOT_FOUND));
    }

    private List<StrategyBacktestReturn> getReturns(StrategyBacktest backtest, LocalDate from, LocalDate to) {
        if (from != null && to != null) {
            return strategyBacktestReturnRepository.findByBacktestAndTradeDateBetweenOrderByTradeDateAsc(backtest, from, to);
        }
        if (from != null) {
            return strategyBacktestReturnRepository.findByBacktestAndTradeDateGreaterThanEqualOrderByTradeDateAsc(backtest, from);
        }
        if (to != null) {
            return strategyBacktestReturnRepository.findByBacktestAndTradeDateLessThanEqualOrderByTradeDateAsc(backtest, to);
        }
        return strategyBacktestReturnRepository.findByBacktestOrderByTradeDateAsc(backtest);
    }

    private Double orZero(Double value) {
        return value != null ? value : 0.0;
    }

    private Long orZero(Long value) {
        return value != null ? value : 0L;
    }
}
