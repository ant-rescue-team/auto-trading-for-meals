package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.MarketDataCommonSymbols;
import com.atm.domain.marketdata.dto.response.RealtimePriceDto;
import com.atm.domain.marketdata.service.RealtimePriceRedisService;
import com.atm.domain.marketdata.sse.RealtimePriceSseService;
import com.atm.domain.user.service.UserService;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.global.dto.ApiResponse;
import com.atm.integration.kis.client.KisCurrentPriceClient;
import com.atm.integration.kis.client.KisIndexPriceClient;
import com.atm.integration.kis.mapper.KisMarketDataMapper;
import com.atm.integration.kis.websocket.KisWebSocketClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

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
    private final UserService userService;

    @GetMapping(value = "/sse", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(
            @AuthenticationPrincipal Long userId,
            @RequestParam(required = false) String codes,
            @RequestParam(name = "symbol_id", required = false) Long symbolId) {

        List<String> normalizedCodes = new ArrayList<>();
        if (codes != null && !codes.isBlank()) {
            normalizedCodes.addAll(Arrays.stream(codes.split(","))
                    .map(this::normalizeCode)
                    .distinct()
                    .toList());
        }
        if (symbolId != null) {
            String code = resolveCodeBySymbolId(symbolId);
            if (!normalizedCodes.contains(code)) {
                normalizedCodes.add(code);
            }
            userService.updateLastViewedSymbol(userId, symbolId);
        }

        if (normalizedCodes.isEmpty()) {
            throw new IllegalArgumentException("either codes or symbol_id is required");
        }

        String emitterId = UUID.randomUUID().toString();
        // Give 0L timeout to prevent premature disconnects
        SseEmitter emitter = new SseEmitter(0L);

        Runnable cleanup = () -> {
            for (String code : normalizedCodes) {
                boolean noSubscribers = realtimePriceSseService.unregister(code, emitterId);
                if (noSubscribers) {
                    kisWebSocketClient.unsubscribe(code);
                }
            }
            if (realtimePriceSseService.totalSubscriberCount() == 0) {
                kisWebSocketClient.disconnect();
            }
        };

        emitter.onCompletion(cleanup);
        emitter.onTimeout(() -> {
            cleanup.run();
            emitter.complete();
        });
        emitter.onError(ignored -> cleanup.run());

        for (String code : normalizedCodes) {
            boolean firstSub = realtimePriceSseService.registerExisting(code, emitterId, emitter);
            if (firstSub) {
                kisWebSocketClient.subscribe(code);
            }
            realtimePriceSseService.sendSystem(emitter, "connected", code, "connected");
            refreshFromApiIfStale(code, Duration.ofSeconds(20));
            realtimePriceSseService.publishFromRedis(code);
        }

        return emitter;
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
                .orElseGet(() -> ApiResponse.error("REALTIME_NOT_FOUND",
                        "No realtime data in redis for code=" + normalized));
    }

    @GetMapping("/symbols/{symbolId}/price")
    public ApiResponse<RealtimePriceDto> getCachedPriceBySymbolId(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long symbolId) {
        try {
            String code = resolveCodeBySymbolId(symbolId);
            userService.updateLastViewedSymbol(userId, symbolId);
            refreshFromApiIfStale(code, Duration.ofSeconds(15));
            return realtimePriceRedisService.getBySymbol(code)
                    .map(ApiResponse::success)
                    .orElseGet(() -> ApiResponse.error(
                            "REALTIME_NOT_FOUND",
                            "No realtime data in redis for symbolId=" + symbolId + ", code=" + code));
        } catch (IllegalArgumentException e) {
            return ApiResponse.error("SYMBOL_NOT_FOUND", e.getMessage());
        }
    }

    private String normalizeCode(String code) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("code is required");
        }
        String normalized = code.trim().toUpperCase();
        if (normalized.length() == 7 && normalized.startsWith("A")) {
            normalized = normalized.substring(1);
        }
        return normalized;
    }

    private String resolveCodeBySymbolId(Long symbolId) {
        if (symbolId == null || symbolId <= 0) {
            throw new IllegalArgumentException("symbol_id is required");
        }

        Optional<String> commonIndexCode = MarketDataCommonSymbols.resolveIndexCode(symbolId)
                .map(this::normalizeCode);
        if (commonIndexCode.isPresent()) {
            return commonIndexCode.get();
        }

        return symbolRepository.findById(symbolId)
                .map(symbol -> normalizeCode(symbol.getCode()))
                .orElseThrow(() -> new IllegalArgumentException("symbol not found: " + symbolId));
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
            log.debug("[MarketDataRealtimeController] realtime refresh failed. code={} message={}", code,
                    e.getMessage());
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
