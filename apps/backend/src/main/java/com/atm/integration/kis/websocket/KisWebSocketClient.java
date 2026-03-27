package com.atm.integration.kis.websocket;

import com.atm.domain.marketdata.dto.response.RealtimePriceDto;
import com.atm.domain.marketdata.service.RealtimePriceRedisService;
import com.atm.domain.marketdata.sse.RealtimePriceSseService;
import com.atm.integration.kis.auth.KisAuthClient;
import com.atm.integration.kis.config.KisProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

@Slf4j
@Component
public class KisWebSocketClient {

    private static final String DEFAULT_WS_URL = "ws://ops.koreainvestment.com:21000";
    private static final String[] DEFAULT_TR_IDS = {"H0STCNT0", "H0STOUP0", "H0STANC0"};
    private static final String[] INDEX_TR_IDS = {"H0UPCNT0"};
    private static final String DEFAULT_CUST_TYPE = "P";
    private static final int STOCK_TRADE_RECORD_SIZE = 46;
    private static final int INDEX_TRADE_RECORD_SIZE = 30;

    private final KisAuthClient kisAuthClient;
    private final KisProperties kisProperties;
    private final RealtimePriceRedisService realtimePriceRedisService;
    private final RealtimePriceSseService realtimePriceSseService;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final Set<String> subscriptions = ConcurrentHashMap.newKeySet();
    private final Set<String> unknownRealtimeTrIds = ConcurrentHashMap.newKeySet();
    private final AtomicBoolean reconnecting = new AtomicBoolean(false);
    private final Object connectLock = new Object();
    private final Object approvalLock = new Object();
    private final Object sendLock = new Object();

    private volatile WebSocket webSocket;
    private volatile String approvalKey;
    private volatile Instant approvalKeyExpiresAt = Instant.EPOCH;
    private CompletableFuture<Void> pendingSend = CompletableFuture.completedFuture(null);

    public KisWebSocketClient(
            KisAuthClient kisAuthClient,
            KisProperties kisProperties,
            RealtimePriceRedisService realtimePriceRedisService,
            RealtimePriceSseService realtimePriceSseService,
            ObjectMapper objectMapper) {
        this.kisAuthClient = kisAuthClient;
        this.kisProperties = kisProperties;
        this.realtimePriceRedisService = realtimePriceRedisService;
        this.realtimePriceSseService = realtimePriceSseService;
        this.objectMapper = objectMapper;
    }

    public void subscribe(String symbolCode) {
        String normalized = normalizeSymbol(symbolCode);
        boolean alreadyConnected = isConnected();
        subscriptions.add(normalized);

        ensureConnected();
        if (alreadyConnected) {
            sendSubscription("1", normalized);
        }
    }

    public void unsubscribe(String symbolCode) {
        String normalized = normalizeSymbol(symbolCode);
        subscriptions.remove(normalized);

        if (isConnected()) {
            sendSubscription("2", normalized);
        }
    }

    public void connect() {
        ensureConnected();
    }

    public void disconnect() {
        subscriptions.clear();
        synchronized (connectLock) {
            if (webSocket != null) {
                try {
                    webSocket.sendClose(WebSocket.NORMAL_CLOSURE, "client disconnect").join();
                } catch (Exception e) {
                    log.warn("[KisWebSocketClient] Close failed: {}", e.getMessage());
                } finally {
                    webSocket = null;
                    resetSendQueue();
                }
            }
        }
    }

    @Scheduled(fixedDelayString = "${kis.api.ws-reconnect-delay-ms:5000}")
    public void reconnectIfNeeded() {
        if (subscriptions.isEmpty() || isConnected() || !reconnecting.compareAndSet(false, true)) {
            return;
        }

        try {
            ensureConnected();
        } catch (Exception e) {
            log.debug("[KisWebSocketClient] Reconnect skipped: {}", e.getMessage());
        } finally {
            reconnecting.set(false);
        }
    }

    private void ensureConnected() {
        if (isConnected()) {
            return;
        }

        synchronized (connectLock) {
            if (isConnected()) {
                return;
            }

            String wsUrl = kisProperties.getWsUrl();
            if (wsUrl == null || wsUrl.isBlank()) {
                wsUrl = DEFAULT_WS_URL;
            }

            try {
                WebSocket socket = httpClient.newWebSocketBuilder()
                        .connectTimeout(Duration.ofSeconds(10))
                        .buildAsync(URI.create(wsUrl), new KisWebSocketListener())
                        .join();
                this.webSocket = socket;
            } catch (Exception e) {
                this.webSocket = null;
                throw new IllegalStateException("Failed to connect KIS websocket", e);
            }
        }
    }

    private boolean isConnected() {
        return webSocket != null;
    }

    private void sendSubscription(String trType, String symbolCode) {
        WebSocket socket = this.webSocket;
        if (socket == null) {
            return;
        }

        String custType = kisProperties.getWsCustType();
        if (custType == null || custType.isBlank()) {
            custType = DEFAULT_CUST_TYPE;
        }

        for (String trId : resolveTrIds(symbolCode)) {
            try {
                String request = objectMapper.writeValueAsString(new WsRequest(
                        new WsHeader(getApprovalKey(), custType, trType, "utf-8"),
                        new WsBody(new WsInput(trId, symbolCode))
                ));
                enqueueSendText(request, trId, trType, symbolCode);
            } catch (Exception e) {
                log.warn("[KisWebSocketClient] Subscription send failed. trId={} trType={} symbol={} message={}",
                        trId, trType, symbolCode, e.getMessage());
            }
        }
    }

    private void enqueueSendText(String request, String trId, String trType, String symbolCode) {
        synchronized (sendLock) {
            pendingSend = pendingSend
                    .handle((ignored, ex) -> null)
                    .thenCompose(ignored -> {
                        WebSocket current = this.webSocket;
                        if (current == null) {
                            return CompletableFuture.completedFuture(null);
                        }
                        return current.sendText(request, true)
                                .handle((ws, ex) -> {
                                    if (ex != null) {
                                        log.warn("[KisWebSocketClient] Subscription send failed. trId={} trType={} symbol={} message={}",
                                                trId, trType, symbolCode, rootMessage(ex));
                                    }
                                    return null;
                                });
                    });
        }
    }

    private void resetSendQueue() {
        synchronized (sendLock) {
            pendingSend = CompletableFuture.completedFuture(null);
        }
    }

    private String rootMessage(Throwable throwable) {
        Throwable current = throwable;
        while (current.getCause() != null) {
            current = current.getCause();
        }
        String message = current.getMessage();
        if (message == null || message.isBlank()) {
            return current.toString();
        }
        return message;
    }

    private String[] resolveTrIds(String symbolCode) {
        if (isIndexCode(symbolCode)) {
            return INDEX_TR_IDS;
        }

        String configured = kisProperties.getWsTrId();
        if (configured == null || configured.isBlank()) {
            return DEFAULT_TR_IDS;
        }
        return java.util.Arrays.stream(configured.split(","))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .distinct()
                .toArray(String[]::new);
    }

    private String getApprovalKey() {
        if (approvalKey != null && Instant.now().isBefore(approvalKeyExpiresAt)) {
            return approvalKey;
        }

        synchronized (approvalLock) {
            if (approvalKey != null && Instant.now().isBefore(approvalKeyExpiresAt)) {
                return approvalKey;
            }

            approvalKey = kisAuthClient.issueApprovalKey();
            approvalKeyExpiresAt = Instant.now().plus(Duration.ofHours(23));
            return approvalKey;
        }
    }

    private void handleTextMessage(String message) {
        if (message == null || message.isBlank()) {
            return;
        }

        char first = message.charAt(0);
        if (first == '0' || first == '1') {
            String[] split = message.split("\\|", 4);
            if (split.length < 4) {
                return;
            }

            if (first == '0') {
                handleRealtimeData(split[1], split[2], split[3]);
            }
            return;
        }

        if (first != '{') {
            return;
        }

        try {
            JsonNode root = objectMapper.readTree(message);
            String trId = root.path("header").path("tr_id").asText("");

            if ("PINGPONG".equals(trId)) {
                WebSocket socket = this.webSocket;
                if (socket != null) {
                    socket.sendPong(ByteBuffer.wrap(message.getBytes(StandardCharsets.UTF_8)));
                }
                return;
            }

            String rtCd = root.path("body").path("rt_cd").asText("");
            String msg = root.path("body").path("msg1").asText("");

            if ("1".equals(rtCd) && !"ALREADY IN SUBSCRIBE".equalsIgnoreCase(msg)) {
                log.warn("[KisWebSocketClient] WS error. trId={} message={}", trId, msg);
                return;
            }

        } catch (Exception e) {
            log.debug("[KisWebSocketClient] WS json parse skipped: {}", e.getMessage());
        }
    }

    private void handleRealtimeData(String trId, String dataCountRaw, String payload) {
        if (isStockTradeTrId(trId)) {
            handleStockRealtimeData(dataCountRaw, payload);
            return;
        }

        if (isIndexTradeTrId(trId)) {
            handleIndexRealtimeData(dataCountRaw, payload);
            return;
        }

        if (unknownRealtimeTrIds.add(trId)) {
            log.warn("[KisWebSocketClient] Unsupported realtime trId={} dataCount={}", trId, dataCountRaw);
        }
    }

    private void handleStockRealtimeData(String dataCountRaw, String payload) {
        int dataCount = Math.max(1, parseIntOrDefault(dataCountRaw, 1));
        String[] fields = payload.split("\\^", -1);
        if (fields.length < 10) {
            return;
        }

        int recordSize = fields.length % dataCount == 0
                ? fields.length / dataCount
                : STOCK_TRADE_RECORD_SIZE;
        if (recordSize <= 0) {
            return;
        }

        int availableRecords = fields.length / recordSize;
        int targetRecords = Math.max(1, Math.min(dataCount, availableRecords));

        for (int i = 0; i < targetRecords; i++) {
            int offset = i * recordSize;
            RealtimePriceDto dto = RealtimePriceDto.builder()
                    .symbol(normalizeIncomingSymbol(readField(fields, offset + 0)))
                    .tradeTime(readField(fields, offset + 1))
                    .currentPrice(readField(fields, offset + 2))
                    .changeSign(readField(fields, offset + 3))
                    .changeAmount(readField(fields, offset + 4))
                    .changeRate(readField(fields, offset + 5))
                    .accumulatedVolume(readField(fields, offset + 13))
                    .accumulatedTradeValue(readField(fields, offset + 14))
                    .businessDate(readField(fields, offset + 33))
                    .build();

            if (dto.getSymbol() != null && !dto.getSymbol().isBlank()) {
                realtimePriceRedisService.save(dto);
                realtimePriceSseService.publishFromRedis(dto.getSymbol());
            }
        }
    }

    private void handleIndexRealtimeData(String dataCountRaw, String payload) {
        int dataCount = Math.max(1, parseIntOrDefault(dataCountRaw, 1));
        String[] fields = payload.split("\\^", -1);
        if (fields.length < 10) {
            return;
        }

        int recordSize = fields.length % dataCount == 0
                ? fields.length / dataCount
                : INDEX_TRADE_RECORD_SIZE;
        if (recordSize <= 0) {
            return;
        }

        int availableRecords = fields.length / recordSize;
        int targetRecords = Math.max(1, Math.min(dataCount, availableRecords));

        for (int i = 0; i < targetRecords; i++) {
            int offset = i * recordSize;
            String indexCode = normalizeIncomingSymbol(readField(fields, offset + 0));
            if (indexCode == null || indexCode.isBlank()) {
                continue;
            }

            RealtimePriceDto dto = RealtimePriceDto.builder()
                    .symbol(indexCode)
                    .tradeTime(readField(fields, offset + 1))
                    .currentPrice(readField(fields, offset + 2))
                    .changeSign(readField(fields, offset + 3))
                    .changeAmount(readField(fields, offset + 4))
                    .changeRate(readField(fields, offset + 9))
                    .accumulatedVolume(readField(fields, offset + 5))
                    .accumulatedTradeValue(readField(fields, offset + 6))
                    .businessDate("")
                    .build();

            realtimePriceRedisService.save(dto);
            realtimePriceSseService.publishFromRedis(dto.getSymbol());
        }
    }

    private boolean isStockTradeTrId(String trId) {
        return "H0STCNT0".equals(trId)
                || "H0UNCNT0".equals(trId)
                || "H0NXCNT0".equals(trId)
                || "H0STOUP0".equals(trId)
                || "H0STANC0".equals(trId)
                || "H0STOAC0".equals(trId);
    }

    private boolean isIndexTradeTrId(String trId) {
        return "H0UPCNT0".equals(trId);
    }

    private int parseIntOrDefault(String value, int defaultValue) {
        try {
            return Integer.parseInt(value);
        } catch (Exception e) {
            return defaultValue;
        }
    }

    private String readField(String[] fields, int index) {
        if (index < 0 || index >= fields.length) {
            return "";
        }
        String value = fields[index];
        return value == null ? "" : value.trim();
    }

    private String normalizeIncomingSymbol(String symbolCode) {
        if (symbolCode == null) {
            return null;
        }

        String normalized = symbolCode.trim().toUpperCase();
        if (normalized.isEmpty()) {
            return null;
        }

        if (normalized.length() == 7 && normalized.startsWith("A")) {
            normalized = normalized.substring(1);
        }

        return normalized;
    }

    private String normalizeSymbol(String symbolCode) {
        String normalized = normalizeIncomingSymbol(symbolCode);
        if (normalized == null) {
            throw new IllegalArgumentException("symbol code is required");
        }
        return normalized;
    }

    private boolean isIndexCode(String symbolCode) {
        return symbolCode != null && symbolCode.matches("\\d{4}");
    }

    private final class KisWebSocketListener implements WebSocket.Listener {

        private final StringBuilder messageBuilder = new StringBuilder();

        @Override
        public void onOpen(WebSocket webSocket) {
            WebSocket.Listener.super.onOpen(webSocket);
            KisWebSocketClient.this.webSocket = webSocket;
            webSocket.request(1);

            for (String symbol : subscriptions) {
                sendSubscription("1", symbol);
            }
        }

        @Override
        public CompletionStage<?> onText(WebSocket webSocket, CharSequence data, boolean last) {
            messageBuilder.append(data);
            if (last) {
                String message = messageBuilder.toString();
                messageBuilder.setLength(0);
                handleTextMessage(message);
            }
            webSocket.request(1);
            return CompletableFuture.completedFuture(null);
        }

        @Override
        public CompletionStage<?> onClose(WebSocket webSocket, int statusCode, String reason) {
            log.warn("[KisWebSocketClient] WebSocket closed. status={} reason={}", statusCode, reason);
            KisWebSocketClient.this.webSocket = null;
            resetSendQueue();
            return CompletableFuture.completedFuture(null);
        }

        @Override
        public void onError(WebSocket webSocket, Throwable error) {
            log.error("[KisWebSocketClient] WebSocket error: {}", error.getMessage(), error);
            KisWebSocketClient.this.webSocket = null;
            resetSendQueue();
        }
    }

    private record WsRequest(WsHeader header, WsBody body) {
    }

    private record WsHeader(
            String approval_key,
            String custtype,
            String tr_type,
            @JsonProperty("content-type") String contentType) {
    }

    private record WsBody(WsInput input) {
    }

    private record WsInput(String tr_id, String tr_key) {
    }
}
