package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.dto.response.RealtimePriceDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class RealtimePriceRedisService {

    private static final String KEY_PREFIX = "market:realtime:price:";
    private static final Duration TTL = Duration.ofHours(24);

    private final StringRedisTemplate stringRedisTemplate;

    public void save(RealtimePriceDto dto) {
        if (dto == null || dto.getSymbol() == null || dto.getSymbol().isBlank()) {
            return;
        }

        String key = buildKey(dto.getSymbol());
        Map<String, String> payload = new HashMap<>();
        payload.put("symbol", dto.getSymbol());
        payload.put("businessDate", emptyToBlank(dto.getBusinessDate()));
        payload.put("tradeTime", emptyToBlank(dto.getTradeTime()));
        payload.put("currentPrice", emptyToBlank(dto.getCurrentPrice()));
        payload.put("changeRate", emptyToBlank(dto.getChangeRate()));
        payload.put("changeAmount", emptyToBlank(dto.getChangeAmount()));
        payload.put("changeSign", emptyToBlank(dto.getChangeSign()));
        payload.put("accumulatedVolume", emptyToBlank(dto.getAccumulatedVolume()));
        payload.put("accumulatedTradeValue", emptyToBlank(dto.getAccumulatedTradeValue()));
        payload.put("updatedAt", Instant.now().toString());

        stringRedisTemplate.opsForHash().putAll(key, payload);
        stringRedisTemplate.expire(key, TTL);
    }

    public Optional<RealtimePriceDto> getBySymbol(String symbolCode) {
        String key = buildKey(symbolCode);
        Map<Object, Object> entries = stringRedisTemplate.opsForHash().entries(key);
        if (entries.isEmpty()) {
            return Optional.empty();
        }

        return Optional.of(RealtimePriceDto.builder()
                .symbol(value(entries, "symbol"))
                .businessDate(value(entries, "businessDate"))
                .tradeTime(value(entries, "tradeTime"))
                .currentPrice(value(entries, "currentPrice"))
                .changeRate(value(entries, "changeRate"))
                .changeAmount(value(entries, "changeAmount"))
                .changeSign(value(entries, "changeSign"))
                .accumulatedVolume(value(entries, "accumulatedVolume"))
                .accumulatedTradeValue(value(entries, "accumulatedTradeValue"))
                .updatedAt(value(entries, "updatedAt"))
                .build());
    }

    public void deleteBySymbol(String symbolCode) {
        stringRedisTemplate.delete(buildKey(symbolCode));
    }

    private String buildKey(String symbolCode) {
        return KEY_PREFIX + symbolCode;
    }

    private String value(Map<Object, Object> map, String key) {
        Object value = map.get(key);
        return value == null ? "" : String.valueOf(value);
    }

    private String emptyToBlank(String value) {
        return value == null ? "" : value;
    }
}
