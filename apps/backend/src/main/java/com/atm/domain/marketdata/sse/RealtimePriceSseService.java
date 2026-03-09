package com.atm.domain.marketdata.sse;

import com.atm.domain.marketdata.dto.response.RealtimePriceDto;
import com.atm.domain.marketdata.service.RealtimePriceRedisService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class RealtimePriceSseService {

    private final RealtimePriceRedisService realtimePriceRedisService;
    private final Map<String, Map<String, SseEmitter>> emittersBySymbol = new ConcurrentHashMap<>();

    public Registration register(String symbolCode) {
        String normalized = normalizeSymbol(symbolCode);
        if (normalized == null) {
            throw new IllegalArgumentException("symbol code is required");
        }

        String emitterId = UUID.randomUUID().toString();
        SseEmitter emitter = new SseEmitter(0L);
        boolean firstSubscriber = registerExisting(normalized, emitterId, emitter);
        return new Registration(normalized, emitterId, emitter, firstSubscriber);
    }

    public boolean registerExisting(String symbolCode, String emitterId, SseEmitter emitter) {
        Map<String, SseEmitter> map = emittersBySymbol.computeIfAbsent(symbolCode, key -> new ConcurrentHashMap<>());
        map.put(emitterId, emitter);
        return map.size() == 1;
    }

    public boolean unregister(String symbolCode, String emitterId) {
        String normalized = normalizeSymbol(symbolCode);
        if (normalized == null) {
            return false;
        }

        Map<String, SseEmitter> map = emittersBySymbol.get(normalized);
        if (map == null) {
            return false;
        }

        SseEmitter removed = map.remove(emitterId);
        if (removed == null) {
            return false;
        }

        if (map.isEmpty()) {
            emittersBySymbol.remove(normalized);
            return true;
        }
        return false;
    }

    public int subscriberCount(String symbolCode) {
        String normalized = normalizeSymbol(symbolCode);
        if (normalized == null) {
            return 0;
        }

        Map<String, SseEmitter> map = emittersBySymbol.get(normalized);
        return map == null ? 0 : map.size();
    }

    public int totalSubscriberCount() {
        return emittersBySymbol.values().stream()
                .mapToInt(Map::size)
                .sum();
    }

    public void publishFromRedis(String symbolCode) {
        String normalized = normalizeSymbol(symbolCode);
        if (normalized == null) {
            return;
        }

        Optional<RealtimePriceDto> dto = realtimePriceRedisService.getBySymbol(normalized);
        dto.ifPresent(value -> broadcast(normalized, "price", value, null));
    }

    public void sendSystem(SseEmitter emitter, String type, String symbolCode, String message) {
        String normalized = normalizeSymbol(symbolCode);
        sendToEmitter(emitter, type, envelope(type, normalized == null ? "" : normalized, null, message));
    }

    private void broadcast(String symbolCode, String type, RealtimePriceDto dto, String message) {
        Map<String, SseEmitter> map = emittersBySymbol.get(symbolCode);
        if (map == null || map.isEmpty()) {
            return;
        }

        Map<String, Object> payload = envelope(type, symbolCode, dto, message);
        for (Map.Entry<String, SseEmitter> entry : map.entrySet()) {
            boolean success = sendToEmitter(entry.getValue(), type, payload);
            if (!success) {
                map.remove(entry.getKey());
            }
        }

        if (map.isEmpty()) {
            emittersBySymbol.remove(symbolCode);
        }
    }

    private Map<String, Object> envelope(String type, String symbolCode, RealtimePriceDto dto, String message) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", type);
        payload.put("code", symbolCode);
        payload.put("data", dto);
        payload.put("message", message);
        return payload;
    }

    private boolean sendToEmitter(SseEmitter emitter, String eventName, Map<String, Object> payload) {
        try {
            emitter.send(SseEmitter.event().name(eventName).data(payload));
            return true;
        } catch (java.io.IOException e) {
            // expected when client disconnects
            return false;
        } catch (Exception e) {
            log.debug("[RealtimePriceSseService] send failed: {}", e.getMessage());
            return false;
        }
    }

    private String normalizeSymbol(String symbolCode) {
        if (symbolCode == null) {
            return null;
        }

        String normalized = symbolCode.trim().toUpperCase();
        return normalized.isEmpty() ? null : normalized;
    }

    public record Registration(String symbolCode, String emitterId, SseEmitter emitter, boolean firstSubscriber) {
    }
}
