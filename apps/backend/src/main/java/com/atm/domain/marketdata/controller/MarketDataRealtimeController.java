package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.dto.response.RealtimePriceDto;
import com.atm.domain.marketdata.service.RealtimePriceRedisService;
import com.atm.domain.marketdata.sse.RealtimePriceSseService;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.global.dto.ApiResponse;
import com.atm.integration.kis.client.KisCurrentPriceClient;
import com.atm.integration.kis.client.KisIndexPriceClient;
import com.atm.integration.kis.mapper.KisMarketDataMapper;
import com.atm.integration.kis.websocket.KisWebSocketClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

@Slf4j
@RestController
@RequestMapping("/api/market-data/realtime")
@RequiredArgsConstructor
public class MarketDataRealtimeController {

    private final KisWebSocketClient kisWebSocketClient;
    private final RealtimePriceRedisService realtimePriceRedisService;
    private final RealtimePriceSseService realtimePriceSseService;
    private final KisCurrentPriceClient kisCurrentPriceClient;
    private final KisIndexPriceClient kisIndexPriceClient;
    private final KisMarketDataMapper kisMarketDataMapper;
    private final SymbolRepository symbolRepository;

    @GetMapping(value = "/sse", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@RequestParam String code) {
        String normalized = normalizeCode(code);
        RealtimePriceSseService.Registration registration = realtimePriceSseService.register(normalized);

        if (registration.firstSubscriber()) {
            kisWebSocketClient.subscribe(normalized);
        }

        Runnable cleanup = () -> {
            boolean noSubscribers = realtimePriceSseService.unregister(normalized, registration.emitterId());
            if (noSubscribers) {
                kisWebSocketClient.unsubscribe(normalized);
            }
        };

        registration.emitter().onCompletion(cleanup);
        registration.emitter().onTimeout(() -> {
            cleanup.run();
            registration.emitter().complete();
        });
        registration.emitter().onError(ignored -> cleanup.run());

        realtimePriceSseService.sendSystem(registration.emitter(), "connected", normalized, "connected");
        refreshFromApiIfStale(normalized, Duration.ofSeconds(20));
        realtimePriceSseService.publishFromRedis(normalized);
        return registration.emitter();
    }

    @PostMapping("/connect")
    public ApiResponse<String> connect() {
        kisWebSocketClient.connect();
        return ApiResponse.success("realtime websocket connected");
    }

    @PostMapping("/disconnect")
    public ApiResponse<String> disconnect() {
        kisWebSocketClient.disconnect();
        return ApiResponse.success("realtime websocket disconnected");
    }

    @PostMapping("/subscribe")
    public ApiResponse<String> subscribe(@RequestParam String code) {
        String normalized = normalizeCode(code);
        kisWebSocketClient.subscribe(normalized);
        return ApiResponse.success("subscribed realtime: " + normalized);
    }

    @PostMapping("/unsubscribe")
    public ApiResponse<String> unsubscribe(@RequestParam String code) {
        String normalized = normalizeCode(code);
        kisWebSocketClient.unsubscribe(normalized);
        return ApiResponse.success("unsubscribed realtime: " + normalized);
    }

    @GetMapping("/price")
    public ApiResponse<RealtimePriceDto> getCachedPrice(@RequestParam String code) {
        String normalized = normalizeCode(code);
        refreshFromApiIfStale(normalized, Duration.ofSeconds(15));
        Optional<RealtimePriceDto> cached = realtimePriceRedisService.getBySymbol(normalized);
        return cached.map(ApiResponse::success)
                .orElseGet(() -> ApiResponse.error("REALTIME_NOT_FOUND", "No realtime data in redis for code=" + normalized));
    }

    @GetMapping("/symbols/{symbolId}/price")
    public ApiResponse<RealtimePriceDto> getCachedPriceBySymbolId(@PathVariable Long symbolId) {
        return symbolRepository.findById(symbolId)
                .map(symbol -> {
                    refreshFromApiIfStale(symbol.getCode(), Duration.ofSeconds(15));
                    return realtimePriceRedisService.getBySymbol(symbol.getCode())
                            .map(ApiResponse::success)
                            .orElseGet(() -> ApiResponse.error(
                                    "REALTIME_NOT_FOUND",
                                    "No realtime data in redis for symbolId=" + symbolId + ", code=" + symbol.getCode()));
                })
                .orElseGet(() -> ApiResponse.error("SYMBOL_NOT_FOUND", "Symbol not found: " + symbolId));
    }

    private String normalizeCode(String code) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("code is required");
        }
        return code.trim().toUpperCase();
    }

    private void refreshFromApiIfStale(String code, Duration maxAge) {
        Optional<RealtimePriceDto> cached = realtimePriceRedisService.getBySymbol(code);
        if (cached.isPresent() && !isStale(cached.get(), maxAge)) {
            return;
        }

        try {
            RealtimePriceDto dto = isIndexCode(code)
                    ? kisMarketDataMapper.toRealtimeIndexPriceDto(code, kisIndexPriceClient.getIndexPrice(code))
                    : kisMarketDataMapper.toRealtimePriceDto(code, kisCurrentPriceClient.getCurrentPrice(code));
            realtimePriceRedisService.save(dto);
        } catch (Exception e) {
            log.debug("[MarketDataRealtimeController] realtime refresh failed. code={} message={}", code, e.getMessage());
        }
    }

    private boolean isStale(RealtimePriceDto dto, Duration maxAge) {
        String updatedAt = dto.getUpdatedAt();
        if (updatedAt == null || updatedAt.isBlank()) {
            return true;
        }

        try {
            Instant ts = Instant.parse(updatedAt);
            return ts.plus(maxAge).isBefore(Instant.now());
        } catch (Exception e) {
            return true;
        }
    }

    private boolean isIndexCode(String code) {
        return code != null && code.matches("\\d{4}");
    }
}
