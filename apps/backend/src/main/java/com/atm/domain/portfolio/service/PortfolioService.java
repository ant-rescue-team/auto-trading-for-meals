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

    @Transactional
    public PortfolioAccount syncPortfolioPerformance(Long userId, String tradingMode, BigDecimal deposit, BigDecimal stockValue, BigDecimal currentTotalAsset, BigDecimal todayPnl, BigDecimal todayPnlRate) {
        LocalDate today = LocalDate.now();
        PortfolioAccount account = findOrCreatePortfolioAccount(userId, tradingMode);
        
        if (account == null) {
            log.warn("[PortfolioService] skip sync - user not found. userId={}", userId);
            return null;
        }

        // 1. 일일 히스토리 업데이트 (오늘자 데이터가 없거나 금액이 바뀌었을 경우)
        upsertDailyHistory(account, today, currentTotalAsset);

        // 2. 성과 지표 계산
        BigDecimal cumulativeReturn = calculateCumulativeReturn(account.getId(), currentTotalAsset);
        BigDecimal mdd = calculateMdd(account.getId());
        BigDecimal winRate = calculateWinRate(userId, tradingMode);

        // 3. 포트폴리오 계좌 정보 업데이트
        account.updatePerformance(deposit, stockValue, currentTotalAsset, todayPnl, todayPnlRate, cumulativeReturn, mdd, winRate);
        return portfolioAccountRepository.save(account);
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

    private void upsertDailyHistory(PortfolioAccount account, LocalDate tradeDate, BigDecimal totalAsset) {
        portfolioHistoryDailyRepository.findByPortfolioIdAndTradeDate(account.getId(), tradeDate)
                .ifPresentOrElse(
                        history -> history.updateTotalAsset(totalAsset),
                        () -> portfolioHistoryDailyRepository.save(PortfolioHistoryDaily.builder()
                                .portfolio(account)
                                .tradeDate(tradeDate)
                                .totalAsset(totalAsset)
                                .build())
                );
    }

    public BigDecimal calculateCumulativeReturn(Long portfolioId, BigDecimal currentAsset) {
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
        LocalDate today = LocalDate.now();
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
}
