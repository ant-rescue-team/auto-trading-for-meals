package com.atm.domain.leaderboard.service;

import com.atm.domain.broker.dto.response.BrokerBalanceSummaryResponse;
import com.atm.domain.broker.entity.UserBrokerKey;
import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.repository.UserBrokerKeyRepository;
import com.atm.domain.broker.service.BrokerService;
import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
import com.atm.domain.leaderboard.repository.LeaderboardCashFlowSnapshotRepository;
import com.atm.domain.leaderboard.repository.LeaderboardSnapshotRepository;
import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.portfolio.entity.PortfolioHistoryDaily;
import com.atm.domain.portfolio.repository.PortfolioAccountRepository;
import com.atm.domain.portfolio.repository.PortfolioHistoryDailyRepository;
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
import java.util.Set;


@Slf4j
@Service
@RequiredArgsConstructor
public class LeaderboardBatchService {

    private static final String DEFAULT_BROKER = "KIS";

    private final PortfolioAccountRepository portfolioAccountRepository;
    private final PortfolioHistoryDailyRepository portfolioHistoryDailyRepository;
    private final LeaderboardSnapshotRepository snapshotRepository;
    private final LeaderboardCashFlowSnapshotRepository cashFlowSnapshotRepository;
    private final UserBrokerKeyRepository userBrokerKeyRepository;
    private final BrokerService brokerService;
    private final com.atm.domain.portfolio.service.PortfolioService portfolioService;



    @Transactional
    public void generateSnapshots(LocalDate targetDate) {
        generateSnapshots(targetDate, true);
    }

    @Transactional
    public void generateSnapshots(LocalDate targetDate, boolean syncFromBroker) {
        log.info("Generating leaderboard snapshots for date: {}, syncFromBroker={}", targetDate, syncFromBroker);

        // 모의투자와 실전투자를 각각 별도로 랭킹 스냅샷 생성
        for (TradingMode tradingMode : List.of(TradingMode.PAPER, TradingMode.LIVE)) {
            List<PortfolioAccount> accounts = syncFromBroker
                    ? syncPortfolioAccountsFromBroker(tradingMode)
                    : loadPortfolioAccountsFromDatabase(tradingMode);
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

    @Transactional
    public void captureDailyCloseSnapshots(LocalDate targetDate) {
        log.info("Capturing daily close snapshots for date: {}", targetDate);

        for (TradingMode tradingMode : List.of(TradingMode.PAPER, TradingMode.LIVE)) {
            List<PortfolioAccount> accounts = syncPortfolioAccountsFromBroker(tradingMode);
            if (accounts.isEmpty()) {
                log.info("No {} accounts found for close snapshot, skipping.", tradingMode.name());
                continue;
            }

            for (PortfolioAccount account : accounts) {
                if (account == null || account.getId() == null || account.getTotalAsset() == null) {
                    continue;
                }
                portfolioService.captureDailyCloseSnapshot(
                        account.getId(),
                        targetDate,
                        account.getTotalAsset(),
                        account.getStockValue()
                );
            }
        }

        log.info("Finished capturing daily close snapshots for date: {}", targetDate);
    }

    private List<PortfolioAccount> syncPortfolioAccountsFromBroker(TradingMode tradingMode) {
        Set<Long> brokerLinkedUserIds = findBrokerLinkedUserIds(tradingMode);
        if (brokerLinkedUserIds.isEmpty()) {
            return List.of();
        }

        Set<Long> syncedUserIds = new LinkedHashSet<>();
        for (Long userId : brokerLinkedUserIds) {
            if (syncSingleUserPortfolio(userId, tradingMode)) {
                syncedUserIds.add(userId);
            }
        }

        if (syncedUserIds.isEmpty()) {
            return List.of();
        }
        return portfolioAccountRepository.findByTradingModeAndUser_IdIn(tradingMode.name(), syncedUserIds);
    }

    private List<PortfolioAccount> loadPortfolioAccountsFromDatabase(TradingMode tradingMode) {
        Set<Long> brokerLinkedUserIds = findBrokerLinkedUserIds(tradingMode);
        if (brokerLinkedUserIds.isEmpty()) {
            return List.of();
        }
        return portfolioAccountRepository.findByTradingModeAndUser_IdIn(tradingMode.name(), brokerLinkedUserIds);
    }

    private Set<Long> findBrokerLinkedUserIds(TradingMode tradingMode) {
        List<UserBrokerKey> brokerKeys = userBrokerKeyRepository.findByBrokerAndTradingMode(DEFAULT_BROKER, tradingMode);
        Set<Long> brokerLinkedUserIds = new LinkedHashSet<>();
        for (UserBrokerKey brokerKey : brokerKeys) {
            if (brokerKey.getUserId() != null) {
                brokerLinkedUserIds.add(brokerKey.getUserId());
            }
        }
        return brokerLinkedUserIds;
    }

    private boolean syncSingleUserPortfolio(Long userId, TradingMode tradingMode) {
        try {
            BrokerBalanceSummaryResponse summary = brokerService.getBalanceSummary(userId, tradingMode);
            BigDecimal deposit = parseAsset(summary != null ? summary.deposit() : null);
            BigDecimal stockValue = parseAsset(summary != null ? summary.stockValue() : null);
            BigDecimal totalAsset = parseAsset(summary != null ? summary.totalAsset() : null);

            if (totalAsset == null) {
                log.warn("[Leaderboard] skip sync - total asset unavailable. userId={}, mode={}", userId, tradingMode);
                return false;
            }

            // PortfolioService를 통해 통합 동기화 및 성과 지표 계산 수행
            portfolioService.syncPortfolioPerformance(userId, tradingMode.name(), deposit, stockValue, totalAsset);

            return true;
        } catch (Exception e) {
            log.warn("[Leaderboard] failed to sync user portfolio - userId={}, mode={}, reason={}",
                    userId, tradingMode, e.getMessage());
            return false;
        }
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
            BigDecimal returnRate = calculateReturnRate(account, targetDate, periodType, tradingMode);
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

    private BigDecimal calculateReturnRate(PortfolioAccount account, LocalDate targetDate, PeriodType periodType, String tradingMode) {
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
        BigDecimal currentAsset = portfolioHistoryDailyRepository
                .findByPortfolioIdAndTradeDate(account.getId(), targetDate)
                .map(PortfolioHistoryDaily::getTotalAsset)
                .orElse(account.getTotalAsset());
        BigDecimal pastAsset = getAssetAtDate(account, pastDate);

        if (currentAsset == null || currentAsset.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO;
        }

        if (pastAsset == null || pastAsset.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO;
        }

        BigDecimal externalFlow = nvl(cashFlowSnapshotRepository.sumDetectedExternalFlowBetween(
                account.getUser().getId(),
                tradingMode,
                pastDate,
                targetDate
        ));

        return currentAsset.subtract(pastAsset).subtract(externalFlow)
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
