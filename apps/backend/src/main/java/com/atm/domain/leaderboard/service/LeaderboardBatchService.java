package com.atm.domain.leaderboard.service;

import com.atm.domain.broker.dto.response.BrokerBalanceSummaryResponse;
import com.atm.domain.broker.entity.UserBrokerKey;
import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.repository.UserBrokerKeyRepository;
import com.atm.domain.broker.service.BrokerService;
import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
import com.atm.domain.leaderboard.repository.LeaderboardSnapshotRepository;
import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.portfolio.entity.PortfolioHistoryDaily;
import com.atm.domain.portfolio.repository.PortfolioAccountRepository;
import com.atm.domain.portfolio.repository.PortfolioHistoryDailyRepository;
import com.atm.domain.trading.entity.LiveTradingExecution;
import com.atm.domain.trading.repository.LiveTradingExecutionRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class LeaderboardBatchService {

    private static final String DEFAULT_BROKER = "KIS";
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final PortfolioAccountRepository portfolioAccountRepository;
    private final PortfolioHistoryDailyRepository portfolioHistoryDailyRepository;
    private final LeaderboardSnapshotRepository snapshotRepository;
    private final UserBrokerKeyRepository userBrokerKeyRepository;
    private final BrokerService brokerService;
    private final LiveTradingExecutionRepository executionRepository;
    private final UserRepository userRepository;

    @Transactional
    public void generateSnapshots(LocalDate targetDate) {
        log.info("Generating leaderboard snapshots for date: {}", targetDate);

        // 모의투자와 실전투자를 각각 별도로 랭킹 스냅샷 생성
        for (TradingMode tradingMode : List.of(TradingMode.PAPER, TradingMode.LIVE)) {
            List<PortfolioAccount> accounts = syncPortfolioAccountsFromBroker(targetDate, tradingMode);
            List<PortfolioAccount> visibleAccounts = filterVisibleAccounts(accounts, tradingMode);
            if (visibleAccounts.isEmpty()) {
                log.info("No {} accounts found, skipping.", tradingMode.name());
                continue;
            }
            for (PeriodType period : PeriodType.values()) {
                generateSnapshotForPeriod(visibleAccounts, targetDate, period, tradingMode.name());
            }
        }

        log.info("Finished generating leaderboard snapshots for date: {}", targetDate);
    }

    private List<PortfolioAccount> syncPortfolioAccountsFromBroker(LocalDate targetDate, TradingMode tradingMode) {
        List<UserBrokerKey> brokerKeys = userBrokerKeyRepository.findByBrokerAndTradingMode(DEFAULT_BROKER, tradingMode);
        if (brokerKeys.isEmpty()) {
            return List.of();
        }

        Set<Long> syncedUserIds = new LinkedHashSet<>();
        for (UserBrokerKey brokerKey : brokerKeys) {
            Long userId = brokerKey.getUserId();
            if (userId == null) {
                continue;
            }
            if (syncSingleUserPortfolio(targetDate, userId, tradingMode)) {
                syncedUserIds.add(userId);
            }
        }

        if (syncedUserIds.isEmpty()) {
            return List.of();
        }
        return portfolioAccountRepository.findByTradingModeAndUser_IdIn(tradingMode.name(), syncedUserIds);
    }

    private boolean syncSingleUserPortfolio(LocalDate targetDate, Long userId, TradingMode tradingMode) {
        try {
            BrokerBalanceSummaryResponse summary = brokerService.getBalanceSummary(userId, tradingMode);
            BigDecimal totalAsset = parseAsset(summary != null ? summary.totalAsset() : null);
            if (totalAsset == null) {
                log.warn("[Leaderboard] skip sync - total asset unavailable. userId={}, mode={}", userId, tradingMode);
                return false;
            }

            PortfolioAccount account = findOrCreatePortfolioAccount(userId, tradingMode.name());
            if (account == null) {
                log.warn("[Leaderboard] skip sync - portfolio account create failed. userId={}, mode={}", userId, tradingMode);
                return false;
            }

            upsertDailyHistory(account, targetDate, totalAsset);

            BigDecimal cumulativeReturn = calculateCumulativeReturn(account.getId(), totalAsset);
            BigDecimal mdd = calculateMdd(account.getId());
            BigDecimal winRate = calculateWinRate(userId, tradingMode.name());

            account.updatePerformance(totalAsset, cumulativeReturn, mdd, winRate);
            portfolioAccountRepository.save(account);
            return true;
        } catch (Exception e) {
            log.warn("[Leaderboard] failed to sync user portfolio - userId={}, mode={}, reason={}",
                    userId, tradingMode, e.getMessage());
            return false;
        }
    }

    private PortfolioAccount findOrCreatePortfolioAccount(Long userId, String tradingMode) {
        Optional<PortfolioAccount> existing =
                portfolioAccountRepository.findFirstByUser_IdAndTradingModeOrderByUpdatedAtDesc(userId, tradingMode);
        if (existing.isPresent()) {
            return existing.get();
        }

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return null;
        }

        return portfolioAccountRepository.save(PortfolioAccount.builder()
                .user(userOpt.get())
                .tradingMode(tradingMode)
                .build());
    }

    private void upsertDailyHistory(PortfolioAccount account, LocalDate targetDate, BigDecimal totalAsset) {
        portfolioHistoryDailyRepository.findByPortfolioIdAndTradeDate(account.getId(), targetDate)
                .ifPresentOrElse(
                        history -> history.updateTotalAsset(totalAsset),
                        () -> portfolioHistoryDailyRepository.save(PortfolioHistoryDaily.builder()
                                .portfolio(account)
                                .tradeDate(targetDate)
                                .totalAsset(totalAsset)
                                .build())
                );
    }

    private BigDecimal calculateCumulativeReturn(Long portfolioId, BigDecimal currentAsset) {
        BigDecimal baseAsset = portfolioHistoryDailyRepository.findTopByPortfolioIdOrderByTradeDateAsc(portfolioId)
                .map(PortfolioHistoryDaily::getTotalAsset)
                .orElse(currentAsset);

        if (baseAsset == null || baseAsset.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return currentAsset.subtract(baseAsset)
                .divide(baseAsset, 8, RoundingMode.HALF_UP)
                .multiply(HUNDRED)
                .setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateMdd(Long portfolioId) {
        List<PortfolioHistoryDaily> history = portfolioHistoryDailyRepository.findByPortfolioIdOrderByTradeDateAsc(portfolioId);
        if (history.isEmpty()) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }

        BigDecimal peak = BigDecimal.ZERO;
        BigDecimal maxDrawdown = BigDecimal.ZERO;

        for (PortfolioHistoryDaily day : history) {
            BigDecimal asset = day.getTotalAsset();
            if (asset == null || asset.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            if (asset.compareTo(peak) > 0) {
                peak = asset;
            }
            if (peak.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            BigDecimal drawdown = peak.subtract(asset)
                    .divide(peak, 8, RoundingMode.HALF_UP)
                    .multiply(HUNDRED);
            if (drawdown.compareTo(maxDrawdown) > 0) {
                maxDrawdown = drawdown;
            }
        }

        return maxDrawdown.setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateWinRate(Long userId, String tradingMode) {
        List<LiveTradingExecution> executions = executionRepository.findByUserIdAndTradingMode(userId, tradingMode);
        long sellCount = 0L;
        long winCount = 0L;

        for (LiveTradingExecution execution : executions) {
            if (!"SELL".equalsIgnoreCase(execution.getSide())) {
                continue;
            }
            if (execution.getPnlRate() == null) {
                continue;
            }
            sellCount++;
            if (execution.getPnlRate() > 0d) {
                winCount++;
            }
        }

        if (sellCount == 0L) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }

        return BigDecimal.valueOf(winCount)
                .multiply(HUNDRED)
                .divide(BigDecimal.valueOf(sellCount), 4, RoundingMode.HALF_UP);
    }

    private BigDecimal parseAsset(String raw) {
        if (raw == null) {
            return null;
        }
        String normalized = raw.replace(",", "").trim();
        if (normalized.isBlank() || "-".equals(normalized)) {
            return null;
        }
        try {
            return new BigDecimal(normalized).setScale(4, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private List<PortfolioAccount> filterVisibleAccounts(List<PortfolioAccount> accounts, TradingMode tradingMode) {
        if (accounts == null || accounts.isEmpty()) {
            return List.of();
        }
        List<PortfolioAccount> result = new ArrayList<>();
        for (PortfolioAccount account : accounts) {
            if (account.getUser() == null) {
                continue;
            }
            boolean visible = tradingMode == TradingMode.PAPER
                    ? account.getUser().isLeaderboardPublicPaper()
                    : account.getUser().isLeaderboardPublicLive();
            if (visible) {
                result.add(account);
            }
        }
        return result;
    }

    private void generateSnapshotForPeriod(List<PortfolioAccount> accounts, LocalDate targetDate, PeriodType periodType, String tradingMode) {
        snapshotRepository.deleteByCalculatedAtAndPeriodTypeAndTradingMode(targetDate, periodType, tradingMode);

        List<SnapshotData> dataList = new ArrayList<>();

        for (PortfolioAccount account : accounts) {
            BigDecimal returnRate = calculateReturnRate(account, targetDate, periodType);
            dataList.add(new SnapshotData(account, returnRate));
        }

        // 정렬: 1순위 수익률 내림차순, 2순위 MDD 오름차순, 3순위 승률 내림차순
        dataList.sort((a, b) -> {
            int cmp = nvl(b.returnRate).compareTo(nvl(a.returnRate));
            if (cmp != 0) return cmp;

            cmp = nvl(a.account.getMdd()).compareTo(nvl(b.account.getMdd()));
            if (cmp != 0) return cmp;

            return nvl(b.account.getWinRate()).compareTo(nvl(a.account.getWinRate()));
        });

        int rank = 1;
        LocalDate prevDate = targetDate.minusDays(1);

        for (SnapshotData data : dataList) {
            Integer prevRank = snapshotRepository.findByCalculatedAtAndPeriodTypeAndTradingModeAndUserId(
                            prevDate, periodType, tradingMode, data.account.getUser().getId())
                    .map(LeaderboardSnapshot::getCurrentRank)
                    .orElse(0);

            LeaderboardSnapshot snapshot = LeaderboardSnapshot.builder()
                    .calculatedAt(targetDate)
                    .periodType(periodType)
                    .tradingMode(tradingMode)
                    .user(data.account.getUser())
                    .portfolio(data.account)
                    .returnRate(data.returnRate)
                    .mdd(nvl(data.account.getMdd()))
                    .winRate(nvl(data.account.getWinRate()))
                    .currentRank(rank++)
                    .prevRank(prevRank)
                    .build();

            snapshotRepository.save(snapshot);
        }
    }

    private BigDecimal calculateReturnRate(PortfolioAccount account, LocalDate targetDate, PeriodType periodType) {
        if (periodType == PeriodType.ALL_TIME) {
            return account.getCumulativeReturn();
        }

        int daysToSubtract;
        switch (periodType) {
            case DAILY: daysToSubtract = 1; break;
            case WEEKLY: daysToSubtract = 7; break;
            case MONTHLY: daysToSubtract = 30; break;
            default: return BigDecimal.ZERO;
        }

        LocalDate pastDate = targetDate.minusDays(daysToSubtract);
        BigDecimal currentAsset = getAssetAtDate(account, targetDate);
        BigDecimal pastAsset = getAssetAtDate(account, pastDate);

        if (pastAsset.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO;
        }

        return currentAsset.subtract(pastAsset)
                .divide(pastAsset, 6, RoundingMode.HALF_UP)
                .multiply(new BigDecimal("100"))
                .setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal getAssetAtDate(PortfolioAccount account, LocalDate date) {
        return portfolioHistoryDailyRepository.findTopByPortfolioIdAndTradeDateLessThanEqualOrderByTradeDateDesc(account.getId(), date)
                .map(PortfolioHistoryDaily::getTotalAsset)
                .orElse(account.getTotalAsset());
    }

    private BigDecimal nvl(BigDecimal value) {
        return value == null ? BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP) : value;
    }

    private static class SnapshotData {
        PortfolioAccount account;
        BigDecimal returnRate;

        SnapshotData(PortfolioAccount account, BigDecimal returnRate) {
            this.account = account;
            this.returnRate = returnRate;
        }
    }
}
