package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.repository.StrategyBacktestRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;

@Service
@RequiredArgsConstructor
@Slf4j
public class StrategyBacktestAsyncService {

    private final StrategyBacktestRepository strategyBacktestRepository;
    private final StrategyBacktestSimulationService strategyBacktestSimulationService;
    private final StringRedisTemplate stringRedisTemplate;

    @Async
    @Transactional
    public void simulateAsync(Long backtestId, String lockKey) {
        try {
            StrategyBacktest backtest = strategyBacktestRepository.findById(backtestId)
                    .orElseThrow(() -> new IllegalStateException("Backtest not found: " + backtestId));

            backtest.markRunning();
            strategyBacktestSimulationService.simulateOneYear(backtest);
        } catch (Exception exception) {
            log.error("[StrategyBacktest] async simulation failed - backtestId={}", backtestId, exception);
            strategyBacktestRepository.findById(backtestId)
                    .ifPresent(backtest -> backtest.markFailed(OffsetDateTime.now()));
        } finally {
            releaseLock(lockKey);
        }
    }

    @Transactional
    public void markFailedAndReleaseLock(Long backtestId, String lockKey) {
        try {
            strategyBacktestRepository.findById(backtestId)
                    .ifPresent(backtest -> backtest.markFailed(OffsetDateTime.now()));
        } finally {
            releaseLock(lockKey);
        }
    }

    private void releaseLock(String lockKey) {
        if (lockKey == null || lockKey.isBlank()) {
            return;
        }
        stringRedisTemplate.delete(lockKey);
    }
}
