package com.atm.domain.leaderboard.service;

import com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse;
import com.atm.domain.broker.entity.UserBrokerKey;
import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.repository.UserBrokerKeyRepository;
import com.atm.domain.broker.service.BrokerService;
import com.atm.domain.leaderboard.entity.LeaderboardCashFlowSnapshot;
import com.atm.domain.leaderboard.repository.LeaderboardCashFlowSnapshotRepository;
import com.atm.domain.trading.entity.LiveTradingExecution;
import com.atm.domain.trading.repository.LiveTradingExecutionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class LeaderboardCashFlowDetectionService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final BigDecimal EXTERNAL_FLOW_THRESHOLD = new BigDecimal("1000");
    private static final String DEFAULT_BROKER = "KIS";

    private final UserBrokerKeyRepository userBrokerKeyRepository;
    private final LiveTradingExecutionRepository executionRepository;
    private final BrokerService brokerService;
    private final LeaderboardCashFlowSnapshotRepository snapshotRepository;

    @Transactional
    public void detectDailyExternalCashFlow(LocalDate tradeDate) {
        Set<AccountKey> targets = collectTargets();
        if (targets.isEmpty()) {
            log.info("[LeaderboardCashFlow] no broker-linked account found. skip detection.");
            return;
        }

        int processed = 0;
        int detected = 0;

        for (AccountKey target : targets) {
            try {
                BigDecimal actualCash = fetchActualCash(target.userId, target.tradingMode);
                if (actualCash == null) {
                    continue;
                }

                Optional<LeaderboardCashFlowSnapshot> prevOpt =
                        snapshotRepository.findTopByUserIdAndTradingModeAndAsOfDateLessThanOrderByAsOfDateDesc(
                                target.userId,
                                target.tradingMode,
                                tradeDate
                        );

                DailyTradeAmount dailyAmount = calculateDailyTradeAmount(target.userId, target.tradingMode, tradeDate);

                BigDecimal expectedBeforeAdjustment;
                if (prevOpt.isEmpty()) {
                    expectedBeforeAdjustment = actualCash;
                } else {
                    expectedBeforeAdjustment = prevOpt.get().getExpectedCash()
                            .subtract(dailyAmount.buyAmount)
                            .add(dailyAmount.sellAmount);
                }

                BigDecimal delta = actualCash.subtract(expectedBeforeAdjustment);
                BigDecimal detectedFlow = delta.abs().compareTo(EXTERNAL_FLOW_THRESHOLD) >= 0
                        ? delta
                        : BigDecimal.ZERO;

                String flowType = null;
                if (detectedFlow.signum() > 0) {
                    flowType = "DEPOSIT";
                    detected++;
                } else if (detectedFlow.signum() < 0) {
                    flowType = "WITHDRAWAL";
                    detected++;
                }

                BigDecimal adjustedExpected = expectedBeforeAdjustment.add(detectedFlow);

                snapshotRepository.save(LeaderboardCashFlowSnapshot.builder()
                        .userId(target.userId)
                        .tradingMode(target.tradingMode)
                        .asOfDate(tradeDate)
                        .actualCash(actualCash)
                        .expectedCash(adjustedExpected)
                        .detectedExternalFlow(detectedFlow)
                        .flowType(flowType)
                        .totalBuyAmount(dailyAmount.buyAmount)
                        .totalSellAmount(dailyAmount.sellAmount)
                        .build());

                if (flowType != null) {
                    log.warn("[LeaderboardCashFlow] external {} detected - userId={}, mode={}, date={}, amount={}, actual={}, expectedBefore={}",
                            flowType,
                            target.userId,
                            target.tradingMode,
                            tradeDate,
                            detectedFlow,
                            actualCash,
                            expectedBeforeAdjustment);
                }

                processed++;
            } catch (Exception e) {
                log.warn("[LeaderboardCashFlow] detection failed - userId={}, mode={}, date={}, reason={}",
                        target.userId,
                        target.tradingMode,
                        tradeDate,
                        e.getMessage());
            }
        }

        log.info("[LeaderboardCashFlow] detection completed - date={}, processed={}, detected={} (threshold={} KRW)",
                tradeDate,
                processed,
                detected,
                EXTERNAL_FLOW_THRESHOLD);
    }

    private Set<AccountKey> collectTargets() {
        List<UserBrokerKey> brokerKeys = userBrokerKeyRepository.findByBroker(DEFAULT_BROKER);
        Set<AccountKey> targets = new LinkedHashSet<>();
        for (UserBrokerKey brokerKey : brokerKeys) {
            if (brokerKey.getUserId() == null || brokerKey.getTradingMode() == null) {
                continue;
            }
            String mode = normalizeMode(brokerKey.getTradingMode().name());
            if (mode == null) {
                continue;
            }
            targets.add(new AccountKey(brokerKey.getUserId(), mode));
        }
        return targets;
    }

    private BigDecimal fetchActualCash(Long userId, String tradingMode) {
        try {
            TradingMode mode = TradingMode.from(tradingMode);
            BrokerAccountBalanceResponse response = brokerService.getAccountBalance(userId, mode);
            if (response == null || response.balance() == null) {
                return null;
            }
            String raw = response.balance().replace(",", "").trim();
            if (raw.isBlank() || "-".equals(raw)) {
                return null;
            }
            return new BigDecimal(raw);
        } catch (Exception e) {
            log.warn("[LeaderboardCashFlow] failed to fetch actual cash - userId={}, mode={}, reason={}",
                    userId,
                    tradingMode,
                    e.getMessage());
            return null;
        }
    }

    private DailyTradeAmount calculateDailyTradeAmount(Long userId, String tradingMode, LocalDate tradeDate) {
        OffsetDateTime start = tradeDate.atStartOfDay(KST).toOffsetDateTime();
        OffsetDateTime end = tradeDate.plusDays(1).atStartOfDay(KST).toOffsetDateTime();

        List<LiveTradingExecution> executions = executionRepository
                .findByUserIdAndTradingModeAndExecutedAtBetween(userId, tradingMode, start, end);

        BigDecimal buy = BigDecimal.ZERO;
        BigDecimal sell = BigDecimal.ZERO;

        for (LiveTradingExecution execution : executions) {
            BigDecimal amount = BigDecimal.valueOf(execution.getAmount() == null ? 0L : execution.getAmount());
            if ("BUY".equalsIgnoreCase(execution.getSide())) {
                buy = buy.add(amount);
            } else if ("SELL".equalsIgnoreCase(execution.getSide())) {
                sell = sell.add(amount);
            }
        }

        return new DailyTradeAmount(buy, sell);
    }

    private String normalizeMode(String tradingMode) {
        if (tradingMode == null) {
            return null;
        }
        String value = tradingMode.trim().toUpperCase();
        if ("PAPER".equals(value) || "LIVE".equals(value)) {
            return value;
        }
        return null;
    }

    private record AccountKey(Long userId, String tradingMode) {
    }

    private record DailyTradeAmount(BigDecimal buyAmount, BigDecimal sellAmount) {
    }
}
