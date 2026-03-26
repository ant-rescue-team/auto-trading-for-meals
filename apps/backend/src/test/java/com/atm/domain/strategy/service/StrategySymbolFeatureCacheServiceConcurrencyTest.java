package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.strategy.entity.StrategySymbolDailyFeature;
import com.atm.domain.strategy.entity.StrategySymbolDailyFeatureId;
import com.atm.domain.strategy.repository.StrategySymbolDailyFeatureRepository;
import com.atm.domain.symbol.entity.Symbol;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StrategySymbolFeatureCacheServiceConcurrencyTest {

    private static final Logger log = LoggerFactory.getLogger(StrategySymbolFeatureCacheServiceConcurrencyTest.class);

    @Mock
    private RedissonClient redissonClient;

    @Mock
    private StrategySymbolDailyFeatureRepository strategySymbolDailyFeatureRepository;

    private StrategySymbolFeatureCacheService service;

    private final Map<String, ReentrantLock> simulatedLocks = new ConcurrentHashMap<>();
    private final Map<StrategySymbolDailyFeatureId, StrategySymbolDailyFeature> simulatedDb = new ConcurrentHashMap<>();

    @BeforeEach
    void setup() {
        simulatedLocks.clear();
        simulatedDb.clear();
        
        // 실제 서비스 인스턴스 생성
        service = new StrategySymbolFeatureCacheService(strategySymbolDailyFeatureRepository, redissonClient);
        
        setupMockLock();
        setupMockRepository();
    }

    private void setupMockLock() {
        when(redissonClient.getLock(anyString())).thenAnswer(invocation -> {
            String key = invocation.getArgument(0);
            ReentrantLock realLock = simulatedLocks.computeIfAbsent(key, k -> new ReentrantLock());
            
            RLock mockLock = mock(RLock.class);
            when(mockLock.tryLock(anyLong(), anyLong(), any(TimeUnit.class))).thenAnswer(lockInvocation -> {
                long waitTime = lockInvocation.getArgument(0);
                TimeUnit unit = lockInvocation.getArgument(2);
                return realLock.tryLock(waitTime, unit);
            });
            
            doAnswer(unlockInvocation -> {
                if (realLock.isHeldByCurrentThread()) {
                    realLock.unlock();
                }
                return null;
            }).when(mockLock).unlock();
            
            return mockLock;
        });
    }

    private void setupMockRepository() {
        when(strategySymbolDailyFeatureRepository.findBySymbolIdInAndTradeDateAndWindowDaysIn(anyList(), any(LocalDate.class), anyList()))
            .thenAnswer(invocation -> {
                List<Long> symbolIds = invocation.getArgument(0);
                LocalDate tradeDate = invocation.getArgument(1);
                List<Integer> windows = invocation.getArgument(2);
                
                return simulatedDb.values().stream()
                    .filter(f -> symbolIds.contains(f.getSymbolId()) && f.getTradeDate().equals(tradeDate) && windows.contains(f.getWindowDays()))
                    .collect(Collectors.toList());
            });

        doAnswer(invocation -> {
            Long symbolId = invocation.getArgument(0);
            LocalDate tradeDate = invocation.getArgument(1);
            Integer windowDays = invocation.getArgument(2);
            Double closePrice = invocation.getArgument(3);
            
            // 인위적인 지연 주입 (병렬성 검증용)
            Thread.sleep(100);

            StrategySymbolDailyFeatureId id = new StrategySymbolDailyFeatureId(symbolId, tradeDate, windowDays);
            if (!simulatedDb.containsKey(id)) {
                StrategySymbolDailyFeature feature = new StrategySymbolDailyFeature(
                    symbolId, tradeDate, windowDays, closePrice, 0, 0.0, 0.0, 0.0
                );
                simulatedDb.put(id, feature);
            }
            return null;
        }).when(strategySymbolDailyFeatureRepository).upsert(anyLong(), any(), anyInt(), anyDouble(), anyInt(), anyDouble(), anyDouble(), anyDouble());
    }

    @Test
    @DisplayName("동일 종목에 대한 동시 요청 시 계산은 1번만 수행되어야 함 (직렬화 검증)")
    void concurrentRequestsForSameSymbolShouldComputeOnce() throws InterruptedException {
        // Given
        LocalDate tradeDate = LocalDate.of(2024, 3, 11);
        Long symbolId = 9991L;
        Symbol symbol = createSymbol(symbolId, "TEST1");
        List<Symbol> symbols = List.of(symbol);
        Map<Long, List<Candle>> history = Map.of(symbolId, createCandles(symbolId, 50));
        Set<Integer> windows = Set.of(1, 5);
        
        int threadCount = 10;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch readyLatch = new CountDownLatch(threadCount);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(threadCount);

        // When
        for (int i = 0; i < threadCount; i++) {
            executor.submit(() -> {
                readyLatch.countDown();
                try {
                    startLatch.await();
                    service.getOrCompute(symbols, tradeDate, windows, history);
                } catch (Exception e) {
                    log.error("Error during concurrent test", e);
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        readyLatch.await();
        startLatch.countDown();
        doneLatch.await(30, TimeUnit.SECONDS);
        executor.shutdown();

        // Then
        // 1. upsert 가 (symbolId, tradeDate) 쌍에 대해 총 windows.size() 번만 호출되었는지 검증
        // 10개의 스레드가 달렸지만, 락 덕분에 한 스레드만 진입하여 각 window(1, 5)에 대해 1번씩만 썼어야 함.
        verify(strategySymbolDailyFeatureRepository, times(windows.size()))
            .upsert(eq(symbolId), eq(tradeDate), anyInt(), anyDouble(), anyInt(), anyDouble(), anyDouble(), anyDouble());
        
        // 2. 모의 DB에 1개 뭉치(window 수에 맞게) 저장되었는지 확인
        // 주의: window가 1, 5 두 개이므로 2개가 저장되어야 함.
        assertThat(simulatedDb).hasSize(2);
    }

    @Test
    @DisplayName("서로 다른 종목에 대한 요청은 병렬로 처리되어야 함 (병렬화 검증)")
    void concurrentRequestsForDifferentSymbolsShouldBeParallel() throws InterruptedException {
        // Given
        LocalDate tradeDate = LocalDate.of(2024, 3, 12);
        int symbolCount = 10;
        List<Symbol> allSymbols = new ArrayList<>();
        Map<Long, List<Candle>> allHistory = new HashMap<>();
        Set<Integer> windows = Set.of(1); // 단순화를 위해 1개씩
        
        for (long i = 1; i <= symbolCount; i++) {
            Long id = 1000L + i;
            allSymbols.add(createSymbol(id, "SYM" + i));
            allHistory.put(id, createCandles(id, 50));
        }

        ExecutorService executor = Executors.newFixedThreadPool(symbolCount);
        CountDownLatch doneLatch = new CountDownLatch(symbolCount);
        
        long startTime = System.currentTimeMillis();

        // When
        for (Symbol s : allSymbols) {
            executor.submit(() -> {
                try {
                    service.getOrCompute(List.of(s), tradeDate, windows, allHistory);
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        doneLatch.await(30, TimeUnit.SECONDS);
        long duration = System.currentTimeMillis() - startTime;
        executor.shutdown();

        // Then
        // 1. 각 종목별로 upsert 가 정확히 1번씩만 호출되었는지 확인
        for (Symbol s : allSymbols) {
            verify(strategySymbolDailyFeatureRepository, times(1))
                .upsert(eq(s.getId()), eq(tradeDate), anyInt(), anyDouble(), anyInt(), anyDouble(), anyDouble(), anyDouble());
        }
        assertThat(simulatedDb).hasSize(symbolCount);

        // 2. 병렬성 검증: 각 upsert 에 100ms 지연이 있으므로, 직렬 처리 시 최소 1000ms 소요됨.
        // 병렬 처리 시 훨씬 적게 소요되어야 함 (CI 안정성을 위해 700ms 미만으로 검증)
        log.info("Total duration for {} symbols in parallel: {}ms", symbolCount, duration);
        assertThat(duration).describedAs("Should be processed in parallel").isLessThan(700);
    }

    private Symbol createSymbol(Long id, String code) {
        Symbol symbol = BeanUtils.instantiateClass(Symbol.class);
        ReflectionTestUtils.setField(symbol, "id", id);
        ReflectionTestUtils.setField(symbol, "code", code);
        ReflectionTestUtils.setField(symbol, "isActive", true);
        return symbol;
    }

    private List<Candle> createCandles(Long symbolId, int count) {
        List<Candle> candles = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            candles.add(Candle.builder()
                    .symbolId(symbolId)
                    .ts(Instant.parse("2024-01-01T00:00:00Z").plusSeconds(86400L * i))
                    .close(10000.0)
                    .adjClose(10000.0)
                    .tradeValue(1000000.0)
                    .timeframe(CandleTimeframe.D)
                    .build());
        }
        return candles;
    }
}
