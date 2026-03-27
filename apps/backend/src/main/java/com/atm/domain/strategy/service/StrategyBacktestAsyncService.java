package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.repository.StrategyBacktestRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class StrategyBacktestAsyncService {

    private static final Duration INTERRUPT_SIGNAL_TTL = Duration.ofMinutes(30);
    private static final String INTERRUPT_SIGNAL_PREFIX = "strategy:backtest:interrupt:";

    private final StrategyBacktestRepository strategyBacktestRepository;
    private final StrategyBacktestSimulationService strategyBacktestSimulationService;
    private final StrategyBacktestProgressSseService strategyBacktestProgressSseService;
    private final StringRedisTemplate stringRedisTemplate;
    private final Map<Long, Thread> runningThreads = new ConcurrentHashMap<>();

    @Async
    @Transactional
    public void simulateAsync(Long backtestId, List<String> lockKeys) {
        Thread currentThread = Thread.currentThread();
        runningThreads.put(backtestId, currentThread);
        String backtestPublicId = null;
        try {
            StrategyBacktest backtest = strategyBacktestRepository.findById(backtestId)
                    .orElseThrow(() -> new IllegalStateException("Backtest not found: " + backtestId));
            backtestPublicId = backtest.getPublicId();

            if (isCanceledStatus(backtest.getStatus())) {
                return;
            }

            if (shouldInterrupt(backtestPublicId)) {
                markCanceled(backtest, "백테스트가 취소되었습니다.");
                return;
            }

            backtest.markRunning();
            strategyBacktestProgressSseService.publishProgress(
                    backtest,
                    "RUNNING",
                    "백테스트 계산 시작",
                    backtest.getStartDate(),
                    0,
                    0
            );
            String runningBacktestPublicId = backtestPublicId;
            strategyBacktestSimulationService.simulateOneYear(backtest, () -> shouldInterrupt(runningBacktestPublicId));
        } catch (BacktestInterruptedException interruptedException) {
            log.info("[StrategyBacktest] async simulation interrupted - backtestId={}", backtestId);
            strategyBacktestRepository.findById(backtestId)
                    .ifPresent(backtest -> markCanceled(backtest, interruptedException.getMessage()));
        } catch (Exception exception) {
            log.error("[StrategyBacktest] async simulation failed - backtestId={}", backtestId, exception);
            strategyBacktestRepository.findById(backtestId)
                    .ifPresent(backtest -> {
                        if (isCanceledStatus(backtest.getStatus())) {
                            return;
                        }
                        markFailed(backtest);
                    });
        } finally {
            runningThreads.remove(backtestId);
            clearInterruptSignal(backtestPublicId);
            releaseLocks(lockKeys);
        }
    }

    @Transactional
    public void markFailedAndReleaseLock(Long backtestId, List<String> lockKeys) {
        try {
            strategyBacktestRepository.findById(backtestId)
                    .ifPresent(backtest -> {
                        if (isCanceledStatus(backtest.getStatus())) {
                            return;
                        }
                        markFailed(backtest);
                    });
        } finally {
            releaseLocks(lockKeys);
        }
    }

    public void requestInterrupt(Long backtestId, String backtestPublicId) {
        if (backtestPublicId != null && !backtestPublicId.isBlank()) {
            stringRedisTemplate.opsForValue().set(
                    buildInterruptSignalKey(backtestPublicId),
                    "1",
                    INTERRUPT_SIGNAL_TTL
            );
        }

        Thread runningThread = runningThreads.get(backtestId);
        if (runningThread != null) {
            runningThread.interrupt();
        }
    }

    public boolean isExecuting(Long backtestId) {
        if (backtestId == null) {
            return false;
        }
        return runningThreads.containsKey(backtestId);
    }

    public void releaseLocks(List<String> lockKeys) {
        if (lockKeys == null || lockKeys.isEmpty()) {
            return;
        }
        List<String> filtered = lockKeys.stream()
                .filter(key -> key != null && !key.isBlank())
                .distinct()
                .toList();
        if (filtered.isEmpty()) {
            return;
        }
        stringRedisTemplate.delete(filtered);
    }

    private void markFailed(StrategyBacktest backtest) {
        backtest.markFailed(OffsetDateTime.now());
        strategyBacktestProgressSseService.publishProgress(
                backtest,
                "FAILED",
                "백테스트 실패",
                null,
                0,
                0
        );
    }

    private void markCanceled(StrategyBacktest backtest, String message) {
        if (backtest == null) {
            return;
        }
        if (isCanceledStatus(backtest.getStatus())) {
            return;
        }
        backtest.markCanceled(OffsetDateTime.now());
        strategyBacktestProgressSseService.publishProgress(
                backtest,
                "CANCELED",
                message != null && !message.isBlank() ? message : "백테스트가 취소되었습니다.",
                null,
                0,
                0
        );
    }

    private boolean shouldInterrupt(String backtestPublicId) {
        return Thread.currentThread().isInterrupted() || isInterruptRequested(backtestPublicId);
    }

    private boolean isInterruptRequested(String backtestPublicId) {
        if (backtestPublicId == null || backtestPublicId.isBlank()) {
            return false;
        }
        return Boolean.TRUE.equals(stringRedisTemplate.hasKey(buildInterruptSignalKey(backtestPublicId)));
    }

    private void clearInterruptSignal(String backtestPublicId) {
        if (backtestPublicId == null || backtestPublicId.isBlank()) {
            return;
        }
        stringRedisTemplate.delete(buildInterruptSignalKey(backtestPublicId));
    }

    private String buildInterruptSignalKey(String backtestPublicId) {
        return INTERRUPT_SIGNAL_PREFIX + backtestPublicId;
    }

    private boolean isCanceledStatus(String status) {
        if (status == null || status.isBlank()) {
            return false;
        }
        String normalized = status.trim().toUpperCase(Locale.ROOT);
        return "CANCELED".equals(normalized) || "CANCELLED".equals(normalized);
    }
}
