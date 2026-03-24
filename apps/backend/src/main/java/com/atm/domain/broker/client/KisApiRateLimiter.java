package com.atm.domain.broker.client;

import com.atm.domain.broker.enums.TradingMode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

/**
 * KIS Open API 호출량 제한기 (사용자별 mode 기준 제한).
 *
 * <h3>배경</h3>
 * KIS 개인 API는 계좌(APP_KEY) 기준으로 모의/실전 유량이 다르다.
 * - 모의투자: 1초당 2건
 * - 실전투자: 1초당 20건
 * 복수의 API 호출 경로가 동시에 동작하면 제한 초과 위험이 생긴다.
 *
 * <h3>구현 방식 — 최소 간격 보장(Per user + mode)</h3>
 * <ul>
 *   <li>모의투자(PAPER): 최소 500ms 간격으로 1회 호출 (≈ 2 req/sec)</li>
 *   <li>실전투자(LIVE): 최소 50ms 간격으로 1회 호출 (≈ 20 req/sec)</li>
 *   <li>고정 윈도우 리필 방식의 경계 버스트를 제거해 슬라이딩 제한 초과를 방지한다.</li>
 * </ul>
 */
@Slf4j
@Component
public class KisApiRateLimiter {

    private static final long PAPER_MIN_INTERVAL_NANOS = TimeUnit.MILLISECONDS.toNanos(500);
    private static final long LIVE_MIN_INTERVAL_NANOS = TimeUnit.MILLISECONDS.toNanos(50);

    private record BucketKey(Long userId, TradingMode mode) {}

    /** 다음 호출 가능 시각(System.nanoTime 기준) */
    private final ConcurrentHashMap<BucketKey, AtomicLong> nextAllowedNanosByBucket = new ConcurrentHashMap<>();

    /**
     * KIS API 호출 전 토큰을 1개 소비한다.
     * 모드별 최소 호출 간격이 확보될 때까지 블록킹 대기한다.
     *
     * @param userId KIS APP_KEY 소유 사용자 ID
     */
    public void acquire(Long userId, TradingMode tradingMode) {
        TradingMode mode = tradingMode != null ? tradingMode : TradingMode.LIVE;
        BucketKey bucketKey = new BucketKey(userId, mode);
        AtomicLong nextAllowed = nextAllowedNanosByBucket.computeIfAbsent(bucketKey, key -> new AtomicLong(0L));
        long minIntervalNanos = resolveMinIntervalNanos(mode);

        while (true) {
            long now = System.nanoTime();
            long previous = nextAllowed.get();
            long grantedAt = Math.max(now, previous);
            long next = grantedAt + minIntervalNanos;
            if (!nextAllowed.compareAndSet(previous, next)) {
                continue;
            }

            long waitNanos = grantedAt - now;
            if (waitNanos <= 0L) {
                return;
            }
            try {
                TimeUnit.NANOSECONDS.sleep(waitNanos);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                log.warn("[KisRateLimiter] 대기 중 인터럽트 - userId={}, mode={}", userId, mode);
            }
            return;
        }
    }

    /** 하위호환: mode 정보가 없는 호출은 LIVE 기본값으로 처리한다. */
    public void acquire(Long userId) {
        acquire(userId, TradingMode.LIVE);
    }

    private long resolveMinIntervalNanos(TradingMode mode) {
        if (mode == TradingMode.PAPER) {
            return PAPER_MIN_INTERVAL_NANOS;
        }
        return LIVE_MIN_INTERVAL_NANOS;
    }
}
