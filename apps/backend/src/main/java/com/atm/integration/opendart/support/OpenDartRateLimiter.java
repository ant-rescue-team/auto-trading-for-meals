package com.atm.integration.opendart.support;

import com.atm.integration.opendart.config.OpenDartProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;

@Component
@RequiredArgsConstructor
public class OpenDartRateLimiter {

    private final OpenDartProperties openDartProperties;
    private final AtomicLong lastCallMillis = new AtomicLong(0);

    public void acquire() {
        long minIntervalMs = Math.max(0, openDartProperties.getMinIntervalMs());
        long now = Instant.now().toEpochMilli();
        long last = lastCallMillis.get();
        long wait = minIntervalMs - (now - last);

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
