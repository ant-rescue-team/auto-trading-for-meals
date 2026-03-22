package com.atm.integration.kis.client;

import com.atm.domain.broker.client.KisTrId;
import com.atm.domain.broker.service.BrokerService;
import com.atm.integration.kis.dto.request.KisOrderRequest;
import com.atm.integration.kis.dto.response.KisOrderResponse;
import com.atm.integration.kis.exception.KisApiException;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisOrderClient {

    private static final String ORDER_CASH_PATH = "/uapi/domestic-stock/v1/trading/order-cash";

    private static final String SIDE_BUY = "BUY";
    private static final String SIDE_SELL = "SELL";
    private static final String MODE_PAPER = "PAPER";
    private static final String MODE_LIVE = "LIVE";

    private final RestClient restClient;
    private final BrokerService brokerService;

    public String placeOrder(Long userId, KisOrderRequest request) {
        validateRequest(userId, request);

        String tradingMode = normalizeTradingMode(request.getTradingMode());
        String side = normalizeSide(request.getSide());
        BrokerService.KisOrderContext context = brokerService.getOrderContext(userId, tradingMode);

        String ordDvsn = request.getPrice() > 0 ? "00" : "01"; // 00: 지정가, 01: 시장가
        String ordUnpr = request.getPrice() > 0 ? String.valueOf(request.getPrice()) : "0";
        String trId = resolveTrId(side, tradingMode);

        brokerService.acquireApiRatePermit(userId);

        try {
            KisOrderResponse response = restClient.post()
                    .uri(context.baseUrl() + ORDER_CASH_PATH)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("authorization", "Bearer " + context.token())
                    .header("appkey", context.appKey())
                    .header("appsecret", context.appSecret())
                    .header("tr_id", trId)
                    .header("custtype", "P")
                    .body(Map.of(
                            "CANO", context.cano(),
                            "ACNT_PRDT_CD", context.prdtCd(),
                            "PDNO", request.getSymbol().trim(),
                            "ORD_DVSN", ordDvsn,
                            "ORD_QTY", String.valueOf(request.getQuantity()),
                            "ORD_UNPR", ordUnpr
                    ))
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
            throw new KisApiException("KIS_HTTP_ERROR", e.getResponseBodyAsString());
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
