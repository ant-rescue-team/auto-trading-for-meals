package com.atm.integration.kis.client;

import com.atm.domain.broker.client.KisTrId;
import com.atm.domain.broker.service.BrokerService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.atm.integration.kis.dto.request.KisOrderRequest;
import com.atm.integration.kis.dto.response.KisOrderResponse;
import com.atm.integration.kis.exception.KisApiException;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisOrderClient {

    private static final String ORDER_CASH_PATH = "/uapi/domestic-stock/v1/trading/order-cash";

    private static final String SIDE_BUY = "BUY";
    private static final String SIDE_SELL = "SELL";
    private static final String MODE_PAPER = "PAPER";
    private static final String MODE_LIVE = "LIVE";
    private static final int MAX_TRANSIENT_RETRY_ATTEMPTS = 4;
    private static final String RATE_LIMIT_MSG_CODE = "EGW00201";
    private static final String GATEWAY_ROUTING_MSG_CODE = "EGW00202";
    private static final String IO_INTERRUPTED_MSG_CODE = "KIS_IO_INTERRUPTED";
    private static final long BASE_TRANSIENT_BACKOFF_MS = 250L;
    private static final long MAX_TRANSIENT_BACKOFF_MS = 2_000L;
    private static final long BASE_GATEWAY_BACKOFF_MS = 800L;
    private static final long MAX_GATEWAY_BACKOFF_MS = 5_000L;
    private static final String TOKEN_EXPIRED_MSG_CODE = "EGW00123";
    private static final Set<String> RETRIABLE_MSG_CODES = Set.of(
            RATE_LIMIT_MSG_CODE,
            GATEWAY_ROUTING_MSG_CODE,
            IO_INTERRUPTED_MSG_CODE
    );
    private static final MediaType JSON_UTF8_MEDIA_TYPE = MediaType.parseMediaType("application/json;charset=UTF-8");

    private final RestClient restClient;
    private final BrokerService brokerService;
    private final ObjectMapper objectMapper;

    public String placeOrder(Long userId, KisOrderRequest request) {
        validateRequest(userId, request);

        String tradingMode = normalizeTradingMode(request.getTradingMode());
        String side = normalizeSide(request.getSide());
        String ordDvsn = request.getPrice() > 0 ? "00" : "01"; // 00: 지정가, 01: 시장가
        String ordUnpr = request.getPrice() > 0 ? String.valueOf(request.getPrice()) : "0";
        String trId = resolveTrId(side, tradingMode);
        boolean tokenRefreshAttempted = false;

        KisApiException lastException = null;
        for (int attempt = 1; attempt <= MAX_TRANSIENT_RETRY_ATTEMPTS; attempt++) {
            BrokerService.KisOrderContext context = brokerService.getOrderContext(userId, tradingMode);
            brokerService.acquireApiRatePermit(userId, tradingMode);
            try {
                return executeOrderRequest(userId, request, tradingMode, side, context, ordDvsn, ordUnpr, trId);
            } catch (KisApiException e) {
                lastException = e;
                if (isTokenExpiredFailure(e) && !tokenRefreshAttempted) {
                    tokenRefreshAttempted = true;
                    log.warn("[KisOrderClient] token expired. forcing token refresh and retry - userId={}, mode={}, side={}, symbol={}, qty={}, msgCd={}",
                            userId,
                            tradingMode,
                            side,
                            request.getSymbol(),
                            request.getQuantity(),
                            e.getMsgCd());
                    brokerService.refreshOrderContext(userId, tradingMode);
                    continue;
                }

                if (!isRetriableGatewayFailure(e) || attempt >= MAX_TRANSIENT_RETRY_ATTEMPTS) {
                    throw e;
                }

                long backoffMs = computeTransientBackoffMs(attempt, e.getMsgCd());
                log.warn("[KisOrderClient] transient gateway failure. retrying - userId={}, mode={}, side={}, symbol={}, qty={}, attempt={}/{}, msgCd={}, delayMs={}",
                        userId,
                        tradingMode,
                        side,
                        request.getSymbol(),
                        request.getQuantity(),
                        attempt,
                        MAX_TRANSIENT_RETRY_ATTEMPTS,
                        e.getMsgCd(),
                        backoffMs);
                sleepQuietly(backoffMs);
            }
        }

        if (lastException != null) {
            throw lastException;
        }
        throw new KisApiException("KIS_ORDER_RETRY_EXHAUSTED", "KIS 주문 재시도가 모두 소진되었습니다.");
    }

    private String executeOrderRequest(
            Long userId,
            KisOrderRequest request,
            String tradingMode,
            String side,
            BrokerService.KisOrderContext context,
            String ordDvsn,
            String ordUnpr,
            String trId
    ) {
        try {
            String requestBody = buildOrderRequestBody(context, request, ordDvsn, ordUnpr);
            KisOrderResponse response = restClient.post()
                    .uri(context.baseUrl() + ORDER_CASH_PATH)
                    .contentType(JSON_UTF8_MEDIA_TYPE)
                    .header("authorization", "Bearer " + context.token())
                    .header("appkey", context.appKey())
                    .header("appsecret", context.appSecret())
                    .header("tr_id", trId)
                    .header("custtype", "P")
                    .body(requestBody)
                    .retrieve()
                    .body(KisOrderResponse.class);

            if (response == null) {
                throw new KisApiException("KIS_EMPTY_RESPONSE", "KIS 주문 응답이 비어 있습니다.");
            }

            if (!"0".equals(response.getRtCd())) {
                throw new KisApiException(response.getMsgCd(), response.getMsg1());
            }

            String orderNo = response.getOutput() != null ? response.getOutput().getOrderNo() : null;
            if (orderNo == null || orderNo.isBlank()) {
                throw new KisApiException("KIS_ORDER_NO_MISSING", "KIS 주문번호가 응답에 없습니다.");
            }

            log.info("[KisOrderClient] order placed successfully - userId={}, mode={}, side={}, symbol={}, qty={}, orderNo={}",
                    userId, tradingMode, side, request.getSymbol(), request.getQuantity(), orderNo);
            return orderNo;
        } catch (RestClientResponseException e) {
            log.error("[KisOrderClient] order request failed - status={}, body={}",
                    e.getStatusCode(), e.getResponseBodyAsString());
            throw mapHttpException(e);
        } catch (RestClientException e) {
            log.error("[KisOrderClient] order request interrupted - message={}", e.getMessage());
            throw mapClientException(e);
        }
    }

    private String buildOrderRequestBody(
            BrokerService.KisOrderContext context,
            KisOrderRequest request,
            String ordDvsn,
            String ordUnpr
    ) {
        Map<String, String> payload = new LinkedHashMap<>();
        payload.put("CANO", context.cano());
        payload.put("ACNT_PRDT_CD", context.prdtCd());
        payload.put("PDNO", request.getSymbol().trim());
        payload.put("ORD_DVSN", ordDvsn);
        payload.put("ORD_QTY", String.valueOf(request.getQuantity()));
        payload.put("ORD_UNPR", ordUnpr);
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            throw new KisApiException("KIS_ORDER_SERIALIZE_ERROR", "주문 요청 직렬화에 실패했습니다.");
        }
    }

    private KisApiException mapHttpException(RestClientResponseException e) {
        String body = e.getResponseBodyAsString();
        String msgCd = extractMsgCode(body);
        String msg = extractMsg(body);
        if (msgCd == null || msgCd.isBlank()) {
            msgCd = "KIS_HTTP_ERROR";
        }
        if (msg == null || msg.isBlank()) {
            msg = body == null || body.isBlank() ? e.getMessage() : body;
        }
        return new KisApiException(msgCd, msg);
    }

    private KisApiException mapClientException(RestClientException e) {
        String message = e.getMessage();
        if (isInterruptedIoFailure(message)) {
            return new KisApiException(
                    IO_INTERRUPTED_MSG_CODE,
                    "요청 중 네트워크 연결이 중단되었습니다. 잠시 후 재시도해주세요."
            );
        }
        String fallback = (message == null || message.isBlank())
                ? "KIS 주문 요청 중 클라이언트 오류가 발생했습니다."
                : message;
        return new KisApiException("KIS_CLIENT_ERROR", fallback);
    }

    private boolean isInterruptedIoFailure(String message) {
        if (message == null || message.isBlank()) {
            return false;
        }
        String lower = message.toLowerCase();
        return lower.contains("request was interrupted")
                || lower.contains("i/o error on post request")
                || lower.contains("connection reset")
                || lower.contains("read timed out")
                || lower.contains("software caused connection abort");
    }

    private String extractMsgCode(String body) {
        if (body == null || body.isBlank()) {
            return null;
        }
        try {
            JsonNode root = objectMapper.readTree(body);
            String msgCd = text(root, "msg_cd");
            if (msgCd != null && !msgCd.isBlank()) {
                return msgCd.trim();
            }
            String message = text(root, "message");
            if (message != null && !message.isBlank()) {
                return message.trim();
            }
        } catch (Exception ignored) {
            // fallback to string scan below
        }

        for (String code : RETRIABLE_MSG_CODES) {
            if (body.contains(code)) {
                return code;
            }
        }
        if (body.contains(TOKEN_EXPIRED_MSG_CODE)) {
            return TOKEN_EXPIRED_MSG_CODE;
        }
        return null;
    }

    private String extractMsg(String body) {
        if (body == null || body.isBlank()) {
            return null;
        }
        try {
            JsonNode root = objectMapper.readTree(body);
            String msg1 = text(root, "msg1");
            if (msg1 != null && !msg1.isBlank()) {
                return msg1.trim();
            }
            String message = text(root, "message");
            if (message != null && !message.isBlank()) {
                return message.trim();
            }
        } catch (Exception ignored) {
            // fallback
        }
        return body;
    }

    private String text(JsonNode root, String fieldName) {
        JsonNode node = root != null ? root.get(fieldName) : null;
        if (node == null || node.isNull()) {
            return null;
        }
        String value = node.asText(null);
        return value != null ? value.trim() : null;
    }

    private boolean isRetriableGatewayFailure(KisApiException e) {
        if (e == null) {
            return false;
        }

        Set<String> candidates = new HashSet<>();
        if (e.getMsgCd() != null) {
            candidates.add(e.getMsgCd().trim().toUpperCase());
        }
        String message = e.getMessage();
        if (message != null && !message.isBlank()) {
            String upper = message.toUpperCase();
            for (String code : RETRIABLE_MSG_CODES) {
                if (upper.contains(code)) {
                    candidates.add(code);
                }
            }
        }
        return candidates.stream().anyMatch(RETRIABLE_MSG_CODES::contains);
    }

    private boolean isTokenExpiredFailure(KisApiException e) {
        if (e == null) {
            return false;
        }
        String msgCd = e.getMsgCd();
        if (msgCd != null && TOKEN_EXPIRED_MSG_CODE.equalsIgnoreCase(msgCd.trim())) {
            return true;
        }
        String message = e.getMessage();
        if (message == null) {
            return false;
        }
        String trimmed = message.trim();
        return trimmed.contains(TOKEN_EXPIRED_MSG_CODE)
                || trimmed.contains("기간이 만료된 token")
                || trimmed.toLowerCase().contains("expired token");
    }

    private long computeTransientBackoffMs(int attempt, String msgCd) {
        boolean gatewayRoutingError = msgCd != null && GATEWAY_ROUTING_MSG_CODE.equalsIgnoreCase(msgCd.trim());
        long base = gatewayRoutingError ? BASE_GATEWAY_BACKOFF_MS : BASE_TRANSIENT_BACKOFF_MS;
        long cap = gatewayRoutingError ? MAX_GATEWAY_BACKOFF_MS : MAX_TRANSIENT_BACKOFF_MS;
        long exp = base * (1L << Math.min(5, Math.max(0, attempt - 1)));
        long jitter = ThreadLocalRandom.current().nextLong(100L, 251L);
        return Math.min(cap, exp + jitter);
    }

    private void sleepQuietly(long millis) {
        try {
            Thread.sleep(Math.max(1L, millis));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private void validateRequest(Long userId, KisOrderRequest request) {
        if (userId == null) {
            throw new IllegalArgumentException("userId is required");
        }
        if (request == null) {
            throw new IllegalArgumentException("request is required");
        }
        if (request.getSymbol() == null || request.getSymbol().isBlank()) {
            throw new IllegalArgumentException("symbol is required");
        }
        if (request.getSide() == null || request.getSide().isBlank()) {
            throw new IllegalArgumentException("side is required");
        }
        if (request.getQuantity() <= 0L) {
            throw new IllegalArgumentException("quantity must be positive");
        }
        if (request.getPrice() < 0L) {
            throw new IllegalArgumentException("price must be non-negative");
        }
    }

    private String normalizeTradingMode(String mode) {
        String normalized = mode == null ? MODE_LIVE : mode.trim().toUpperCase();
        if (!MODE_PAPER.equals(normalized) && !MODE_LIVE.equals(normalized)) {
            throw new IllegalArgumentException("tradingMode must be PAPER or LIVE");
        }
        return normalized;
    }

    private String normalizeSide(String side) {
        String normalized = side.trim().toUpperCase();
        if (!SIDE_BUY.equals(normalized) && !SIDE_SELL.equals(normalized)) {
            throw new IllegalArgumentException("side must be BUY or SELL");
        }
        return normalized;
    }

    private String resolveTrId(String side, String tradingMode) {
        if (SIDE_BUY.equals(side)) {
            return KisTrId.of(KisTrId.ORDER_CASH_BUY_PAPER, KisTrId.ORDER_CASH_BUY_LIVE, tradingMode);
        }
        return KisTrId.of(KisTrId.ORDER_CASH_SELL_PAPER, KisTrId.ORDER_CASH_SELL_LIVE, tradingMode);
    }
}
