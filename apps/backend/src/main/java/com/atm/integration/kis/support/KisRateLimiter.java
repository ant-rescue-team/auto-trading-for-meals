package com.atm.integration.kis.support;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;

@Component
public class KisRateLimiter {

    private final AtomicLong lastCallMillis = new AtomicLong(0);
    private static final long MIN_INTERVAL_MS = 120;

    public void acquire() {
        long now = Instant.now().toEpochMilli();
        long last = lastCallMillis.get();
        long wait = MIN_INTERVAL_MS - (now - last);
        if (wait > 0) {
            try {
                Thread.sleep(wait);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        lastCallMillis.set(Instant.now().toEpochMilli());
    }
}
