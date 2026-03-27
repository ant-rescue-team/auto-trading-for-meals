package com.atm.domain.trading.service;

import com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse;
import com.atm.domain.broker.dto.response.BrokerHoldingResponse;
import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.strategy.entity.StrategyBacktestDefaults;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.repository.StrategyBacktestDefaultsRepository;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import com.atm.domain.strategy.service.StrategyRebalancePlanner;
import com.atm.domain.strategy.service.StrategySelectionService;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.entity.LiveTradingSession;
import com.atm.domain.trading.repository.LiveTradingOrderRepository;
import com.atm.domain.trading.repository.LiveTradingSessionRepository;
import com.atm.domain.broker.service.BrokerService;
import com.atm.domain.user.service.UserNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class LiveTradingOpeningPlanService {

    private static final ZoneId KST_ZONE = ZoneId.of("Asia/Seoul");
    private static final LocalTime MARKET_OPEN_TIME = LocalTime.of(9, 0);
    private static final int DEFAULT_MAX_HOLDINGS = 10;
    private static final double DEFAULT_GAP_BUFFER_RATIO = 0.01d; // 1.0%
    private static final String DEFAULT_REBALANCE_CYCLE = "WEEKLY";
    private static final List<String> RUNNING_SESSION_STATUSES = List.of("RUNNING");
    private static final List<String> TOMORROW_OPENING_PLAN_STATUSES = List.of(
            LiveTradingOrder.STATUS_PENDING,
            LiveTradingOrder.STATUS_QUEUED
    );
    private static final int MAX_REBALANCE_CYCLE_ITERATIONS = 1024;

    private final StrategyDraftRepository strategyDraftRepository;
    private final StrategyBacktestDefaultsRepository strategyBacktestDefaultsRepository;
    private final StrategyRebalancePlanner strategyRebalancePlanner;
    private final CandleRepository candleRepository;
    private final LiveTradingOrderQueueService orderQueueService;
    private final LiveTradingOrderRepository liveTradingOrderRepository;
    private final LiveTradingSessionRepository liveTradingSessionRepository;
    private final BrokerService brokerService;
    private final UserNotificationService userNotificationService;

    public int refreshOpeningBuyPlan(Long userId, LiveTradingSession session) {
        if (session == null || session.getId() == null || session.getStrategyId() == null) {
            return 0;
        }

        int canceledCount = orderQueueService.cancelPendingBatchOpenOrdersBySession(
                session.getId(),
                "전략 시작/교체로 익일 주문안 재계산"
        );

        Optional<StrategyDraft> draftOptional =
                strategyDraftRepository.findByUserIdAndId(userId, session.getStrategyId());
        if (draftOptional.isEmpty()) {
            log.warn("[OpeningPlan] 전략 없음 - userId={}, strategyId={}, canceled={}",
                    userId, session.getStrategyId(), canceledCount);
            return 0;
        }

        int maxHoldings = resolveMaxHoldings(userId);
        StrategyBacktestDefaults defaults = strategyBacktestDefaultsRepository.findByUserId(userId).orElse(null);
        double feeRatio = resolvePercentRatio(defaults != null ? defaults.getFee() : null);
        double slippageRatio = resolvePercentRatio(defaults != null ? defaults.getSlippage() : null);
        double priceBufferRatio = DEFAULT_GAP_BUFFER_RATIO + feeRatio + slippageRatio;

        LocalDate asOfDate = LocalDate.now(KST_ZONE);
        List<StrategySelectionService.CandidateSelection> candidates =
                strategyRebalancePlanner.rankCandidatesForInitialRebalance(
                        draftOptional.get(),
                        asOfDate,
                        maxHoldings,
                        Set.of()
                );
        OffsetDateTime scheduledAt = resolveNextMarketOpenAt();
        List<BrokerHoldingResponse> holdings =
                brokerService.getHoldingsForLiquidation(userId, session.getTradingMode());
        Set<String> holdingSymbolCodes = holdings.stream()
                .filter(holding -> holding.holdingQty() > 0)
                .map(BrokerHoldingResponse::symbolCode)
                .map(this::normalizeSymbolCode)
                .filter(code -> !code.isBlank())
                .collect(Collectors.toCollection(HashSet::new));

        Set<String> targetSymbolCodes = candidates.stream()
                .map(candidate -> normalizeSymbolCode(candidate.symbol().getCode()))
                .filter(code -> !code.isBlank())
                .collect(Collectors.toCollection(HashSet::new));

        int enqueuedSellCount = 0;
        for (BrokerHoldingResponse holding : holdings) {
            String holdingCode = normalizeSymbolCode(holding.symbolCode());
            if (holding.holdingQty() <= 0 || holdingCode.isBlank()) {
                continue;
            }
            if (targetSymbolCodes.contains(holdingCode)) {
                continue;
            }

            orderQueueService.enqueueRebalanceSell(
                    session.getId(),
                    userId,
                    session.getStrategyId(),
                    session.getTradingMode(),
                    null,
                    holdingCode,
                    resolveSymbolName(holding.symbolName(), holdingCode),
                    holding.holdingQty(),
                    scheduledAt
            );
            enqueuedSellCount++;
        }

        List<StrategySelectionService.CandidateSelection> buyCandidates = candidates.stream()
                .filter(candidate -> !holdingSymbolCodes.contains(normalizeSymbolCode(candidate.symbol().getCode())))
                .toList();

        if (candidates.isEmpty()) {
            log.info("[OpeningPlan] 후보 없음 - userId={}, sessionId={}, strategyId={}, asOfDate={}, canceled={}, sellEnqueued={}",
                    userId,
                    session.getId(),
                    session.getStrategyId(),
                    asOfDate,
                    canceledCount,
                    enqueuedSellCount);
            return enqueuedSellCount;
        }

        if (buyCandidates.isEmpty()) {
            log.info("[OpeningPlan] 신규 매수 대상 없음 - userId={}, sessionId={}, strategyId={}, candidates={}, heldTargets={}, canceled={}, sellEnqueued={}",
                    userId,
                    session.getId(),
                    session.getStrategyId(),
                    candidates.size(),
                    targetSymbolCodes.size(),
                    canceledCount,
                    enqueuedSellCount);
            return enqueuedSellCount;
        }

        AvailableCashSnapshot availableCashSnapshot = resolveAvailableCash(userId, session.getTradingMode());
        long availableCash = availableCashSnapshot.availableCash();
        if (availableCash <= 0) {
            if (availableCashSnapshot.lookupFailed()) {
                log.warn("[OpeningPlan] 주문가능 현금 조회실패 - userId={}, sessionId={}, mode={}, canceled={}, sellEnqueued={}",
                        userId,
                        session.getId(),
                        session.getTradingMode(),
                        canceledCount,
                        enqueuedSellCount);
            } else {
                log.info("[OpeningPlan] 주문가능 현금 부족 - userId={}, sessionId={}, mode={}, canceled={}, sellEnqueued={}",
                        userId,
                        session.getId(),
                        session.getTradingMode(),
                        canceledCount,
                        enqueuedSellCount);
            }
            return enqueuedSellCount;
        }

        long perSymbolBudget = Math.max(1L, availableCash / buyCandidates.size());
        int enqueuedBuyCount = 0;
        for (StrategySelectionService.CandidateSelection candidate : buyCandidates) {
            Symbol symbol = candidate.symbol();
            Long referencePrice = resolveLatestReferencePrice(symbol.getId());
            if (referencePrice == null || referencePrice <= 0) {
                continue;
            }

            double bufferedReferencePrice = Math.ceil(referencePrice * (1.0d + priceBufferRatio));
            if (bufferedReferencePrice <= 0.0d) {
                continue;
            }

            long quantity = (long) Math.floor(perSymbolBudget / bufferedReferencePrice);
            if (quantity <= 0) {
                continue;
            }

            orderQueueService.enqueueOpeningBuy(
                    session.getId(),
                    userId,
                    session.getStrategyId(),
                    session.getTradingMode(),
                    symbol.getId(),
                    symbol.getCode(),
                    symbol.getName(),
                    quantity,
                    scheduledAt
            );
            enqueuedBuyCount++;
        }

        int totalEnqueued = enqueuedSellCount + enqueuedBuyCount;
        log.info("[OpeningPlan] 익일 주문안 갱신 완료 - userId={}, sessionId={}, strategyId={}, candidates={}, buyEnqueued={}, sellEnqueued={}, totalEnqueued={}, canceled={}, asOfDate={}, scheduledAt={}",
                userId,
                session.getId(),
                session.getStrategyId(),
                buyCandidates.size(),
                enqueuedBuyCount,
                enqueuedSellCount,
                totalEnqueued,
                canceledCount,
                asOfDate,
                scheduledAt);
        log.info("[OpeningPlan] 기준가 버퍼 적용 - sessionId={}, gapBufferRatio={}, feeRatio={}, slippageRatio={}, totalBufferRatio={}",
                session.getId(),
                DEFAULT_GAP_BUFFER_RATIO,
                feeRatio,
                slippageRatio,
                priceBufferRatio);
        return totalEnqueued;
    }

    public int refreshPlansForTomorrowRebalance(LocalDate baseDate) {
        LocalDate todayTradingDay = alignToTradingDay(baseDate == null ? LocalDate.now(KST_ZONE) : baseDate);
        LocalDate tomorrowTradingDay = resolveNextTradingDay(todayTradingDay);
        List<LiveTradingSession> runningSessions = liveTradingSessionRepository.findByStatusIn(RUNNING_SESSION_STATUSES);

        int dueSessions = 0;
        int refreshedSessions = 0;
        int totalEnqueued = 0;
        Map<Long, String> rebalanceCycleByUser = new HashMap<>();

        for (LiveTradingSession session : runningSessions) {
            if (session.getUserId() == null || session.getStartedAt() == null) {
                continue;
            }

            String rebalanceCycle = rebalanceCycleByUser.computeIfAbsent(
                    session.getUserId(),
                    this::resolveRebalanceCycle
            );
            LocalDate sessionStartDate = session.getStartedAt().atZoneSameInstant(KST_ZONE).toLocalDate();
            boolean cycleDueTomorrow = isTomorrowRebalanceDue(sessionStartDate, rebalanceCycle, tomorrowTradingDay);
            boolean hasTomorrowOpeningPlan = hasPendingOpeningBuyForDate(session.getId(), tomorrowTradingDay);
            if (!cycleDueTomorrow && !hasTomorrowOpeningPlan) {
                continue;
            }

            dueSessions++;
            try {
                int enqueued = refreshOpeningBuyPlan(session.getUserId(), session);
                totalEnqueued += enqueued;
                refreshedSessions++;
                userNotificationService.createTomorrowRebalancePlanNotification(
                        session.getUserId(),
                        session.getId(),
                        session.getStrategyId(),
                        resolveStrategyNameForNotification(session.getUserId(), session.getStrategyId()),
                        session.getTradingMode(),
                        tomorrowTradingDay,
                        enqueued
                );
                log.info("[OpeningPlan] 내일 리밸런싱 대상 주문안 갱신 - userId={}, sessionId={}, strategyId={}, cycle={}, tomorrow={}, enqueued={}",
                        session.getUserId(),
                        session.getId(),
                        session.getStrategyId(),
                        rebalanceCycle,
                        tomorrowTradingDay,
                        enqueued);
            } catch (Exception e) {
                log.warn("[OpeningPlan] 내일 리밸런싱 대상 갱신 실패 - userId={}, sessionId={}, strategyId={}, cycle={}, tomorrow={}, message={}",
                        session.getUserId(),
                        session.getId(),
                        session.getStrategyId(),
                        rebalanceCycle,
                        tomorrowTradingDay,
                        e.getMessage(),
                        e);
            }
        }

        log.info("[OpeningPlan] 내일 리밸런싱 자동갱신 완료 - today={}, tomorrow={}, runningSessions={}, dueSessions={}, refreshedSessions={}, enqueued={}",
                todayTradingDay,
                tomorrowTradingDay,
                runningSessions.size(),
                dueSessions,
                refreshedSessions,
                totalEnqueued);
        return refreshedSessions;
    }

    private int resolveMaxHoldings(Long userId) {
        return strategyBacktestDefaultsRepository.findByUserId(userId)
                .map(StrategyBacktestDefaults::getMaxHoldings)
                .map(this::parsePositiveInt)
                .filter(value -> value > 0)
                .orElse(DEFAULT_MAX_HOLDINGS);
    }

    private double resolvePercentRatio(String raw) {
        if (raw == null || raw.isBlank()) {
            return 0.0d;
        }
        String normalized = raw.replace("%", "").replaceAll("[^0-9.\\-]", "");
        if (normalized.isBlank()) {
            return 0.0d;
        }
        try {
            return Math.max(0.0d, Double.parseDouble(normalized) / 100.0d);
        } catch (NumberFormatException e) {
            return 0.0d;
        }
    }

    private AvailableCashSnapshot resolveAvailableCash(Long userId, String tradingMode) {
        BrokerAccountBalanceResponse response = brokerService.getAccountBalance(userId, tradingMode);
        String rawBalance = response != null ? response.balance() : null;
        boolean lookupFailed = rawBalance == null || rawBalance.isBlank() || "-".equals(rawBalance.trim());
        return new AvailableCashSnapshot(parsePositiveLong(rawBalance), lookupFailed);
    }

    private Long resolveLatestReferencePrice(Long symbolId) {
        return candleRepository.findTopBySymbolIdAndTimeframeOrderByTsDesc(symbolId, CandleTimeframe.D)
                .map(this::extractPositivePrice)
                .orElse(null);
    }

    private Long extractPositivePrice(Candle candle) {
        if (candle == null) {
            return null;
        }
        Double adjClose = candle.getAdjClose();
        if (adjClose != null && adjClose > 0) {
            return Math.round(adjClose);
        }
        Double close = candle.getClose();
        if (close != null && close > 0) {
            return Math.round(close);
        }
        return null;
    }

    private OffsetDateTime resolveNextMarketOpenAt() {
        ZonedDateTime now = ZonedDateTime.now(KST_ZONE);
        LocalDate baseDate = now.toLocalDate();
        LocalTime currentTime = now.toLocalTime();

        if (isOpenDay(baseDate) && currentTime.isBefore(MARKET_OPEN_TIME)) {
            return baseDate.atTime(MARKET_OPEN_TIME).atZone(KST_ZONE).toOffsetDateTime();
        }

        LocalDate nextDate = baseDate.plusDays(1);
        while (!isOpenDay(nextDate)) {
            nextDate = nextDate.plusDays(1);
        }
        return nextDate.atTime(MARKET_OPEN_TIME).atZone(KST_ZONE).toOffsetDateTime();
    }

    private boolean isOpenDay(LocalDate date) {
        DayOfWeek dayOfWeek = date.getDayOfWeek();
        return dayOfWeek != DayOfWeek.SATURDAY && dayOfWeek != DayOfWeek.SUNDAY;
    }

    private int parsePositiveInt(String raw) {
        long value = parsePositiveLong(raw);
        if (value > Integer.MAX_VALUE) {
            return Integer.MAX_VALUE;
        }
        return (int) value;
    }

    private long parsePositiveLong(String raw) {
        if (raw == null || raw.isBlank()) {
            return 0L;
        }
        String digits = raw.replaceAll("[^0-9]", "");
        if (digits.isBlank()) {
            return 0L;
        }
        try {
            return Long.parseLong(digits);
        } catch (NumberFormatException e) {
            return 0L;
        }
    }

    private String normalizeSymbolCode(String symbolCode) {
        if (symbolCode == null) {
            return "";
        }
        String normalized = symbolCode.trim().toUpperCase();
        if (normalized.startsWith("A")) {
            return normalized.substring(1);
        }
        return normalized;
    }

    private String resolveSymbolName(String symbolName, String fallbackCode) {
        if (symbolName == null || symbolName.isBlank()) {
            return fallbackCode;
        }
        return symbolName.trim();
    }

    private String resolveRebalanceCycle(Long userId) {
        return strategyBacktestDefaultsRepository.findByUserId(userId)
                .map(StrategyBacktestDefaults::getRebalanceCycle)
                .filter(cycle -> cycle != null && !cycle.isBlank())
                .orElse(DEFAULT_REBALANCE_CYCLE);
    }

    private String resolveStrategyNameForNotification(Long userId, Long strategyId) {
        if (strategyId == null) {
            return "전략";
        }
        return strategyDraftRepository.findByUserIdAndId(userId, strategyId)
                .map(StrategyDraft::getName)
                .filter(name -> name != null && !name.isBlank())
                .orElse("전략#" + strategyId);
    }

    private boolean isTomorrowRebalanceDue(LocalDate sessionStartDate, String rebalanceCycle, LocalDate tomorrowTradingDay) {
        LocalDate anchorDate = alignToTradingDay(sessionStartDate);
        LocalDate nextRebalance = computeNextRebalanceOnOrAfter(anchorDate, rebalanceCycle, tomorrowTradingDay);
        return tomorrowTradingDay.equals(nextRebalance);
    }

    private LocalDate computeNextRebalanceOnOrAfter(LocalDate anchorDate, String rebalanceCycle, LocalDate targetDate) {
        LocalDate cursor = alignToTradingDay(anchorDate);
        for (int i = 0; i < MAX_REBALANCE_CYCLE_ITERATIONS; i++) {
            LocalDate next = alignToTradingDay(strategyRebalancePlanner.nextRebalanceDate(cursor, rebalanceCycle));
            if (!next.isBefore(targetDate)) {
                return next;
            }
            cursor = next;
        }
        return null;
    }

    private LocalDate alignToTradingDay(LocalDate date) {
        LocalDate cursor = date;
        while (!isOpenDay(cursor)) {
            cursor = cursor.minusDays(1);
        }
        return cursor;
    }

    private LocalDate resolveNextTradingDay(LocalDate date) {
        LocalDate cursor = date.plusDays(1);
        while (!isOpenDay(cursor)) {
            cursor = cursor.plusDays(1);
        }
        return cursor;
    }

    private boolean hasPendingOpeningBuyForDate(Long sessionId, LocalDate tradingDate) {
        if (sessionId == null || tradingDate == null) {
            return false;
        }
        OffsetDateTime dayStart = tradingDate.atStartOfDay(KST_ZONE).toOffsetDateTime();
        OffsetDateTime nextDayStart = tradingDate.plusDays(1).atStartOfDay(KST_ZONE).toOffsetDateTime();
        return liveTradingOrderRepository
                .existsBySessionIdAndOrderTypeAndStatusInAndScheduledAtGreaterThanEqualAndScheduledAtLessThan(
                        sessionId,
                        LiveTradingOrder.TYPE_OPENING_BUY,
                        TOMORROW_OPENING_PLAN_STATUSES,
                        dayStart,
                        nextDayStart
                );
    }

    private record AvailableCashSnapshot(
            long availableCash,
            boolean lookupFailed
    ) {
    }
}
