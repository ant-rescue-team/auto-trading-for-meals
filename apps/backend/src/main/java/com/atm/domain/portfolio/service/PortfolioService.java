package com.atm.domain.portfolio.service;

import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.portfolio.entity.PortfolioHistoryDaily;
import com.atm.domain.portfolio.repository.PortfolioAccountRepository;
import com.atm.domain.portfolio.repository.PortfolioHistoryDailyRepository;
import com.atm.domain.trading.entity.LiveTradingExecution;
import com.atm.domain.trading.repository.LiveTradingExecutionRepository;
import com.atm.domain.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class PortfolioService {

    private final PortfolioAccountRepository portfolioAccountRepository;
    private final PortfolioHistoryDailyRepository portfolioHistoryDailyRepository;
    private final LiveTradingExecutionRepository executionRepository;
    private final UserRepository userRepository;

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final ZoneId KST_ZONE = ZoneId.of("Asia/Seoul");

    @Transactional
    public PortfolioAccount syncPortfolioPerformance(Long userId, String tradingMode, BigDecimal deposit, BigDecimal stockValue, BigDecimal currentTotalAsset) {
        PortfolioAccount account = findOrCreatePortfolioAccount(userId, tradingMode);
        
        if (account == null) {
            log.warn("[PortfolioService] skip sync - user not found. userId={}", userId);
            return null;
        }

        BigDecimal initialAsset = resolveInitialAsset(account, currentTotalAsset);
        account.initializeInitialAsset(initialAsset);

        // 1. 성과 지표 계산
        BigDecimal cumulativeReturn = calculateCumulativeReturn(initialAsset, currentTotalAsset);
        BigDecimal mdd = calculateMdd(account.getId());
        BigDecimal winRate = calculateWinRate(userId, tradingMode);
        BigDecimal todayPnl = calculateTodayPnl(account.getId(), currentTotalAsset);
        BigDecimal todayPnlRate = calculateTodayPnlRate(account.getId(), currentTotalAsset);

        // 2. 포트폴리오 계좌 정보 업데이트 (실시간)
        account.updatePerformance(deposit, stockValue, currentTotalAsset, todayPnl, todayPnlRate, cumulativeReturn, mdd, winRate);
        return portfolioAccountRepository.save(account);
    }

    @Transactional
    public void captureDailyCloseSnapshot(
            Long portfolioId,
            LocalDate tradeDate,
            BigDecimal totalAsset,
            BigDecimal stockValue
    ) {
        if (portfolioId == null || tradeDate == null || totalAsset == null) {
            return;
        }
        portfolioAccountRepository.findById(portfolioId)
                .ifPresent(account -> upsertDailyHistory(account, tradeDate, totalAsset, stockValue));
    }


    private PortfolioAccount findOrCreatePortfolioAccount(Long userId, String tradingMode) {
        Optional<PortfolioAccount> existing =
                portfolioAccountRepository.findFirstByUser_IdAndTradingModeOrderByUpdatedAtDesc(userId, tradingMode);
        if (existing.isPresent()) {
            return existing.get();
        }

        return userRepository.findById(userId)
                .map(user -> portfolioAccountRepository.save(PortfolioAccount.builder()
                        .user(user)
                        .tradingMode(tradingMode)
                        .build()))
                .orElse(null);
    }

    private void upsertDailyHistory(
            PortfolioAccount account,
            LocalDate tradeDate,
            BigDecimal totalAsset,
            BigDecimal stockValue
    ) {
        portfolioHistoryDailyRepository.findByPortfolioIdAndTradeDate(account.getId(), tradeDate)
                .ifPresentOrElse(
                        history -> history.updateSnapshot(totalAsset, stockValue),
                        () -> portfolioHistoryDailyRepository.save(PortfolioHistoryDaily.builder()
                                .portfolio(account)
                                .tradeDate(tradeDate)
                                .totalAsset(totalAsset)
                                .stockValue(stockValue)
                                .build())
                );
    }

    public BigDecimal calculateCumulativeReturn(BigDecimal baseAsset, BigDecimal currentAsset) {
        if (baseAsset == null || baseAsset.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return currentAsset.subtract(baseAsset)
                .divide(baseAsset, 8, RoundingMode.HALF_UP)
                .multiply(HUNDRED)
                .setScale(4, RoundingMode.HALF_UP);
    }

    public BigDecimal calculateTodayPnl(Long portfolioId, BigDecimal currentAsset) {
        BigDecimal previousCloseAsset = findPreviousCloseAsset(portfolioId, LocalDate.now(KST_ZONE));
        if (previousCloseAsset == null) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return currentAsset.subtract(previousCloseAsset).setScale(4, RoundingMode.HALF_UP);
    }

    public BigDecimal calculateTodayPnlRate(Long portfolioId, BigDecimal currentAsset) {
        BigDecimal previousCloseAsset = findPreviousCloseAsset(portfolioId, LocalDate.now(KST_ZONE));
        if (previousCloseAsset == null || previousCloseAsset.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        BigDecimal todayPnl = currentAsset.subtract(previousCloseAsset);
        return todayPnl
                .divide(previousCloseAsset, 8, RoundingMode.HALF_UP)
                .multiply(HUNDRED)
                .setScale(4, RoundingMode.HALF_UP);
    }

    public BigDecimal calculateMdd(Long portfolioId) {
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

    public BigDecimal calculateWinRate(Long userId, String tradingMode) {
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

    public BigDecimal calculateTodayWinRate(Long userId, String tradingMode) {
        LocalDate today = LocalDate.now(KST_ZONE);
        List<LiveTradingExecution> executions = executionRepository.findByUserIdAndTradingMode(userId, tradingMode);
        long sellCount = 0L;
        long winCount = 0L;

        for (LiveTradingExecution execution : executions) {
            if (!"SELL".equalsIgnoreCase(execution.getSide())) {
                continue;
            }
            if (execution.getExecutedAt() == null || !execution.getExecutedAt().toLocalDate().equals(today)) {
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

    private BigDecimal resolveInitialAsset(PortfolioAccount account, BigDecimal currentTotalAsset) {
        if (account.getInitialAsset() != null && account.getInitialAsset().compareTo(BigDecimal.ZERO) > 0) {
            return account.getInitialAsset();
        }
        return portfolioHistoryDailyRepository.findTopByPortfolioIdOrderByTradeDateAsc(account.getId())
                .map(PortfolioHistoryDaily::getTotalAsset)
                .filter(asset -> asset != null && asset.compareTo(BigDecimal.ZERO) > 0)
                .orElse(currentTotalAsset);
    }

    private BigDecimal findPreviousCloseAsset(Long portfolioId, LocalDate baseDate) {
        return portfolioHistoryDailyRepository
                .findTopByPortfolioIdAndTradeDateLessThanEqualOrderByTradeDateDesc(portfolioId, baseDate.minusDays(1))
                .map(PortfolioHistoryDaily::getTotalAsset)
                .filter(asset -> asset != null && asset.compareTo(BigDecimal.ZERO) > 0)
                .orElse(null);
    }
}
