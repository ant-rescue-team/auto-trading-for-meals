package com.atm.domain.leaderboard.service;

import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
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
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class LeaderboardBatchService {

    private final PortfolioAccountRepository portfolioAccountRepository;
    private final PortfolioHistoryDailyRepository portfolioHistoryDailyRepository;
    private final LeaderboardSnapshotRepository snapshotRepository;

    @Transactional
    public void generateSnapshots(LocalDate targetDate) {
        log.info("Generating leaderboard snapshots for date: {}", targetDate);

        // 모의투자와 실전투자를 각각 별도로 랭킹 스냅샷 생성
        for (String tradingMode : List.of("PAPER", "LIVE")) {
            List<PortfolioAccount> accounts = portfolioAccountRepository.findByTradingMode(tradingMode);
            if (accounts.isEmpty()) {
                log.info("No {} accounts found, skipping.", tradingMode);
                continue;
            }
            for (PeriodType period : PeriodType.values()) {
                generateSnapshotForPeriod(accounts, targetDate, period, tradingMode);
            }
        }

        log.info("Finished generating leaderboard snapshots for date: {}", targetDate);
    }

    private void generateSnapshotForPeriod(List<PortfolioAccount> accounts, LocalDate targetDate, PeriodType periodType, String tradingMode) {
        List<SnapshotData> dataList = new ArrayList<>();
        
        for (PortfolioAccount account : accounts) {
            BigDecimal returnRate = calculateReturnRate(account, targetDate, periodType);
            dataList.add(new SnapshotData(account, returnRate));
        }

        // 정렬: 1순위 수익률 내림차순, 2순위 MDD 오름차순, 3순위 승률 내림차순
        dataList.sort((a, b) -> {
            int cmp = b.returnRate.compareTo(a.returnRate);
            if (cmp != 0) return cmp;
            
            cmp = a.account.getMdd().compareTo(b.account.getMdd());
            if (cmp != 0) return cmp;
            
            return b.account.getWinRate().compareTo(a.account.getWinRate());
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
                    .mdd(data.account.getMdd())
                    .winRate(data.account.getWinRate())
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
        return portfolioHistoryDailyRepository.findByPortfolioIdAndTradeDate(account.getId(), date)
                .map(PortfolioHistoryDaily::getTotalAsset)
                .orElse(account.getTotalAsset());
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
