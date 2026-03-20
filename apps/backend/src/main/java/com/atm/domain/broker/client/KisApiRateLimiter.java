package com.atm.domain.broker.client;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.concurrent.*;

/**
 * KIS Open API 호출량 제한기 (사용자별 10 req/sec).
 *
 * <h3>배경</h3>
 * KIS 개인 API는 APP_KEY 당 초당 10회 호출을 초과하면 429(Too Many Requests)를 반환한다.
 * 복수의 전략이 동시에 실행될 경우 단일 스레드에서 직렬 처리되던 API 호출이 병렬화되어
 * 제한을 초과할 위험이 생긴다.
 *
 * <h3>구현 방식 — Semaphore Token Bucket (per-user)</h3>
 * <ul>
 *   <li>사용자(userId)별로 {@link Semaphore}(허용량 10)를 보관한다.</li>
 *   <li>1초마다 스케줄러가 각 버킷을 최대 10으로 채운다.</li>
 *   <li>KIS 호출 직전 {@link #acquire(Long)}를 호출하면 가용 토큰이 없을 때 블록킹 대기한다.</li>
 * </ul>
 *
 * <h3>한계 및 개선 방향</h3>
 * <ul>
 *   <li>현재 구현은 1초 고정 윈도우 방식으로 1초 경계에서 최대 20 req 순간 폭발이 이론상 가능하다.</li>
 *   <li>다중 인스턴스 배포 시 인스턴스 간 공유가 안 된다. → Redisson RRateLimiter로 교체 고려.</li>
 *   <li>실 운영에서는 KIS API 응답 헤더의 잔여 호출량을 읽어 동적으로 조정하면 더 정확하다.</li>
 * </ul>
 */
@Slf4j
@Component
public class KisApiRateLimiter {

    private static final int MAX_PERMITS_PER_SEC = 10;

    /** userId → 해당 사용자의 잔여 호출 토큰 */
    private final ConcurrentHashMap<Long, Semaphore> buckets = new ConcurrentHashMap<>();
    private ScheduledExecutorService scheduler;

    @PostConstruct
    public void init() {
        scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "kis-rate-limiter-refill");
            t.setDaemon(true);
            return t;
        });
        // 매 1초마다 모든 사용자 버킷을 10으로 채운다
        scheduler.scheduleAtFixedRate(this::refillAll, 1, 1, TimeUnit.SECONDS);
        log.info("[KisRateLimiter] 초기화 완료 - {} req/sec/user", MAX_PERMITS_PER_SEC);
    }

    /**
     * KIS API 호출 전 토큰을 1개 소비한다.
     * 토큰이 부족하면 여유가 생길 때까지 블록킹 대기한다.
     *
     * @param userId KIS APP_KEY 소유 사용자 ID
     */
    public void acquire(Long userId) {
        Semaphore bucket = buckets.computeIfAbsent(userId,
                id -> new Semaphore(MAX_PERMITS_PER_SEC));
        try {
            bucket.acquire();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("[KisRateLimiter] 토큰 대기 중 인터럽트 - userId={}", userId);
        }
    }

    private void refillAll() {
        buckets.forEach((userId, bucket) -> {
            int deficit = MAX_PERMITS_PER_SEC - bucket.availablePermits();
            if (deficit > 0) {
                bucket.release(deficit);
            }
        });
    }

    @PreDestroy
    public void destroy() {
        if (scheduler != null) {
            scheduler.shutdown();
        }
    }
}