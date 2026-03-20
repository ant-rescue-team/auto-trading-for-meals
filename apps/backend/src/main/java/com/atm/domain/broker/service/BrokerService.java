package com.atm.domain.broker.service;

import com.atm.domain.broker.client.KisApiRateLimiter;
import com.atm.domain.broker.client.KisTrId;
import com.atm.domain.broker.dto.kis.*;
import com.atm.domain.broker.dto.request.BrokerKeyRegisterRequest;
import com.atm.domain.broker.dto.response.*;
import com.atm.domain.broker.entity.UserBrokerKey;
import com.atm.domain.broker.exception.BrokerErrorCode;
import com.atm.domain.broker.repository.UserBrokerKeyRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BrokerService {

    // ── 토큰 캐시 ───────────────────────────────────────────────
    private static class KisTokenInfo {
        final String token;
        final long   expiryTimeMs;
        KisTokenInfo(String token, long expiryTimeMs) {
            this.token        = token;
            this.expiryTimeMs = expiryTimeMs;
        }
    }
    private final Map<String, KisTokenInfo> tokenCache = new ConcurrentHashMap<>();

    // ── KIS API 컨텍스트 (메서드 간 공유 파싱 결과) ─────────────
    /**
     * KIS API 호출에 필요한 모든 파라미터를 담은 내부 컨텍스트.
     * {@link #buildContext(Long, String)} 에서 생성되며,
     * 계좌번호 파싱 / 호스트 추출 등 중복 로직을 한 곳에서 처리한다.
     */
    private record KisApiContext(
            String token,
            String appKey,
            String appSecret,
            String cano,     // 계좌번호 앞 8자리
            String prdtCd,   // 계좌상품코드 (기본 "01")
            String host,
            int    port
    ) {}

    // ── 상수 ───────────────────────────────────────────────────
    private static final String     KIS_TOKEN_PATH   = "/oauth2/tokenP";
    private static final String     DEFAULT_BROKER   = "KIS";
    private static final Set<String> VALID_MODES     = Set.of("PAPER", "LIVE");

    private static final String KIS_LIVE_BASE  = "https://openapi.koreainvestment.com:9443";
    private static final String KIS_PAPER_BASE = "https://openapivts.koreainvestment.com:29443";

    private final UserBrokerKeyRepository userBrokerKeyRepository;
    private final RestClient              restClient;
    private final KisApiRateLimiter       rateLimiter;

    // ==========================================================
    // Public API
    // ==========================================================

    /** KIS API 키 검증 후 저장 (upsert). */
    @Transactional
    public void registerKey(Long userId, BrokerKeyRegisterRequest request) {
        String mode = toUpperMode(request.tradingMode());
        validateKisApiKey(request.appKey(), request.appSecret(), mode);

        UserBrokerKey brokerKey = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .map(existing -> {
                    existing.updateKeys(request.appKey(), request.appSecret(), request.accountNumber());
                    return existing;
                })
                .orElseGet(() -> UserBrokerKey.builder()
                        .userId(userId)
                        .broker(DEFAULT_BROKER)
                        .tradingMode(mode)
                        .appKey(request.appKey())
                        .appSecret(request.appSecret())
                        .accountNo(request.accountNumber())
                        .build());

        userBrokerKeyRepository.save(brokerKey);
        log.info("Broker key registered for userId={}, mode={}", userId, mode);
    }

    /** KIS API 키 연동 해제 (삭제). */
    @Transactional
    public void deleteKey(Long userId, String tradingMode) {
        String mode = toUpperMode(tradingMode);
        userBrokerKeyRepository.findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .ifPresentOrElse(
                        key -> {
                            userBrokerKeyRepository.delete(key);
                            log.info("Broker key deleted for userId={}, mode={}", userId, mode);
                        },
                        () -> { throw new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND); }
                );
    }

    /** 연동 상태 조회. */
    public BrokerKeyStatusResponse getStatus(Long userId, String tradingMode) {
        String mode = tradingMode.toUpperCase();
        return userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .map(key -> new BrokerKeyStatusResponse(
                        true,
                        key.getUpdatedAt() != null
                                ? key.getUpdatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"))
                                : LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"))
                ))
                .orElse(new BrokerKeyStatusResponse(false, null));
    }

    /** 예수금(매수가능금액) 조회. */
    public BrokerAccountBalanceResponse getAccountBalance(Long userId, String tradingMode) {
        String mode = toUpperMode(tradingMode);
        KisApiContext ctx = buildContext(userId, mode);
        String trId = KisTrId.of(KisTrId.INQUIRE_PSBL_ORDER_PAPER, KisTrId.INQUIRE_PSBL_ORDER_LIVE, mode);

        try {
            rateLimiter.acquire(userId);
            KisPsblOrderResponse resp = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https").host(ctx.host()).port(ctx.port())
                            .path("/uapi/domestic-stock/v1/trading/inquire-psbl-order")
                            .queryParam("CANO",             ctx.cano())
                            .queryParam("ACNT_PRDT_CD",     ctx.prdtCd())
                            .queryParam("PDNO",             "")
                            .queryParam("ORD_UNPR",         "")
                            .queryParam("ORD_DVSN",         "00")
                            .queryParam("CMA_EVLU_AMT_ICLD_YN", "N")
                            .queryParam("OVRS_ICLD_YN",     "N")
                            .build())
                    .header("authorization", "Bearer " + ctx.token())
                    .header("appkey",    ctx.appKey())
                    .header("appsecret", ctx.appSecret())
                    .header("tr_id",     trId)
                    .retrieve()
                    .body(KisPsblOrderResponse.class);

            if (resp != null && resp.output() != null && resp.output().orderAvailableCash() != null) {
                return new BrokerAccountBalanceResponse(resp.output().orderAvailableCash());
            }
            return new BrokerAccountBalanceResponse("0");

        } catch (org.springframework.web.client.RestClientResponseException e) {
            log.error("Failed to get account balance. KIS API Response: {}", e.getResponseBodyAsString());
            return new BrokerAccountBalanceResponse("-");
        } catch (Exception e) {
            log.error("Failed to get account balance. Exception: {}", e.getMessage(), e);
            return new BrokerAccountBalanceResponse("-");
        }
    }

    /**
     * 대시보드용 계좌 요약 조회.
     * KIS inquire-balance output2 를 기반으로 예수금 / 주식평가금액 / 총자산 / 오늘 손익 / 수익률을 반환한다.
     */
    public BrokerBalanceSummaryResponse getBalanceSummary(Long userId, String tradingMode) {
        String mode = toUpperMode(tradingMode);
        KisApiContext ctx = buildContext(userId, mode);

        KisBalanceResponse balance = callInquireBalance(userId, ctx, mode);
        List<KisBalanceOutput2> output2 = balance.output2();

        if (output2 == null || output2.isEmpty()) {
            log.warn("[Dashboard] KIS inquire-balance output2 없음 - userId={}", userId);
            return new BrokerBalanceSummaryResponse("0", "0", "0", "0", "0", mode);
        }

        KisBalanceOutput2 summary = output2.get(0);
        return new BrokerBalanceSummaryResponse(
                nvl(summary.depositAmount()),
                nvl(summary.stockEvalAmount()),
                nvl(summary.totalEvalAmount()),
                nvl(summary.todayPnl()),
                nvl(summary.todayPnlRate()),
                mode
        );
    }

    /**
     * 보유 종목 목록 조회.
     * KIS inquire-balance output1 기반. 보유수량 0인 항목은 제외한다.
     */
    public List<BrokerHoldingResponse> getHoldings(Long userId, String tradingMode) {
        String mode = toUpperMode(tradingMode);
        KisApiContext ctx = buildContext(userId, mode);

        try {
            KisBalanceResponse balance = callInquireBalance(userId, ctx, mode);
            List<KisBalanceOutput1> output1 = balance.output1();

            if (output1 == null || output1.isEmpty()) return Collections.emptyList();

            return output1.stream()
                    .filter(item -> parseLong(item.holdingQty()) > 0)
                    .map(item -> new BrokerHoldingResponse(
                            item.symbolCode(),
                            item.symbolName(),
                            parseLong(item.holdingQty()),
                            parseDouble(item.avgBuyPrice()),
                            parseLong(item.currentPrice()),
                            parseDouble(item.pnlRate()),
                            parseLong(item.evaluationAmount())
                    ))
                    .toList();

        } catch (Exception e) {
            log.error("[Holdings] KIS inquire-balance 호출 실패 - userId={}: {}", userId, e.getMessage(), e);
            return Collections.emptyList();
        }
    }

    /**
     * 최근 거래 내역 조회.
     * KIS inquire-daily-ccld output1 기반. 미체결(수량 0) 항목은 제외한다.
     *
     * @param fromDate 조회 시작일 (null 이면 오늘 기준 30일 전)
     */
    public List<BrokerTradeResponse> getTrades(Long userId, String tradingMode, LocalDate fromDate) {
        String mode = toUpperMode(tradingMode);
        KisApiContext ctx = buildContext(userId, mode);
        String trId = KisTrId.of(KisTrId.INQUIRE_CCLD_PAPER, KisTrId.INQUIRE_CCLD_LIVE, mode);

        LocalDate endDate   = LocalDate.now();
        LocalDate startDate = fromDate != null ? fromDate : endDate.minusDays(30);
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyyMMdd");
        final String startStr = startDate.format(fmt);
        final String endStr   = endDate.format(fmt);

        try {
            rateLimiter.acquire(userId);
            KisCcldResponse resp = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https").host(ctx.host()).port(ctx.port())
                            .path("/uapi/domestic-stock/v1/trading/inquire-daily-ccld")
                            .queryParam("CANO",             ctx.cano())
                            .queryParam("ACNT_PRDT_CD",     ctx.prdtCd())
                            .queryParam("INQR_STRT_DT",     startStr)
                            .queryParam("INQR_END_DT",      endStr)
                            .queryParam("SLL_BUY_DVSN_CD",  "00")   // 00=전체
                            .queryParam("INQR_DVSN",        "00")   // 00=역순
                            .queryParam("PDNO",             "")
                            .queryParam("CCL_DVSN",         "01")   // 01=체결만
                            .queryParam("ORD_GNO_BRNO",     "")
                            .queryParam("ODNO",             "")
                            .queryParam("INQR_DVSN_3",      "00")
                            .queryParam("INQR_DVSN_1",      "")
                            .queryParam("CTX_AREA_FK100",   "")
                            .queryParam("CTX_AREA_NK100",   "")
                            .build())
                    .header("authorization", "Bearer " + ctx.token())
                    .header("appkey",    ctx.appKey())
                    .header("appsecret", ctx.appSecret())
                    .header("tr_id",     trId)
                    .retrieve()
                    .body(KisCcldResponse.class);

            if (resp == null || resp.output1() == null) return Collections.emptyList();

            return resp.output1().stream()
                    .filter(item -> parseLong(item.quantity()) > 0)
                    .map(item -> {
                        String rawDate = nvl(item.orderDate());
                        String rawTime = nvl(item.orderTime());
                        String formattedDate = rawDate.length() == 8
                                ? rawDate.substring(0, 4) + "-" + rawDate.substring(4, 6) + "-" + rawDate.substring(6)
                                : rawDate;
                        String formattedTime = rawTime.length() == 6
                                ? rawTime.substring(0, 2) + ":" + rawTime.substring(2, 4) + ":" + rawTime.substring(4)
                                : rawTime;

                        String side    = "01".equals(item.sideCode()) ? "SELL" : "BUY";
                        long   qty     = parseLong(item.quantity());
                        long   price   = parseLong(item.price());
                        long   amount  = parseLong(item.amount());

                        Double pnlRate = null;
                        if ("SELL".equals(side)) {
                            double avgBuy = parseDouble(item.avgBuyPrice());
                            if (avgBuy > 0) pnlRate = (price - avgBuy) / avgBuy * 100.0;
                        }

                        return new BrokerTradeResponse(
                                formattedDate, formattedTime,
                                nvl(item.symbolCode()),
                                nvl(item.symbolName()),
                                side, qty, price, amount, pnlRate
                        );
                    })
                    .toList();

        } catch (Exception e) {
            log.error("[Trades] KIS inquire-daily-ccld 호출 실패 - userId={}: {}", userId, e.getMessage(), e);
            return Collections.emptyList();
        }
    }

    // ==========================================================
    // Private helpers
    // ==========================================================

    /**
     * 계좌 파싱 / 호스트 추출 / 토큰 조회를 한 번에 처리.
     * {@code getHoldings}, {@code getBalanceSummary}, {@code getTrades}, {@code getAccountBalance}
     * 모두 이 메서드로 공통 컨텍스트를 생성한다.
     */
    private KisApiContext buildContext(Long userId, String mode) {
        UserBrokerKey key = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .orElseThrow(() -> new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND));

        String token     = getKisToken(key.getAppKey(), key.getAppSecret(), mode);
        String accountNo = key.getAccountNo();
        String cano      = accountNo.length() >= 8 ? accountNo.substring(0, 8) : accountNo;
        String prdtCd    = accountNo.contains("-") ? accountNo.split("-")[1] : "01";
        String baseUrl   = getBaseUrl(mode);
        String host      = baseUrl.replace("https://", "").split(":")[0];
        int    port      = Integer.parseInt(baseUrl.split(":")[2]);

        return new KisApiContext(token, key.getAppKey(), key.getAppSecret(), cano, prdtCd, host, port);
    }

    /**
     * KIS inquire-balance 호출 공통 메서드.
     * {@link #getBalanceSummary} (output2 사용)와 {@link #getHoldings} (output1 사용) 가 공유한다.
     */
    private KisBalanceResponse callInquireBalance(Long userId, KisApiContext ctx, String mode) {
        String trId = KisTrId.of(KisTrId.INQUIRE_BALANCE_PAPER, KisTrId.INQUIRE_BALANCE_LIVE, mode);
        rateLimiter.acquire(userId);

        KisBalanceResponse resp = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .scheme("https").host(ctx.host()).port(ctx.port())
                        .path("/uapi/domestic-stock/v1/trading/inquire-balance")
                        .queryParam("CANO",               ctx.cano())
                        .queryParam("ACNT_PRDT_CD",       ctx.prdtCd())
                        .queryParam("AFHR_FLPR_YN",       "N")
                        .queryParam("OFL_YN",             "")
                        .queryParam("INQR_DVSN",          "02")
                        .queryParam("UNPR_DVSN",          "01")
                        .queryParam("FUND_STTL_ICLD_YN",  "N")
                        .queryParam("FNCG_AMT_AUTO_RDPT_YN", "N")
                        .queryParam("PRCS_DVSN",          "00")
                        .queryParam("CTX_AREA_FK100",     "")
                        .queryParam("CTX_AREA_NK100",     "")
                        .build())
                .header("authorization", "Bearer " + ctx.token())
                .header("appkey",    ctx.appKey())
                .header("appsecret", ctx.appSecret())
                .header("tr_id",     trId)
                .retrieve()
                .body(KisBalanceResponse.class);

        return resp != null ? resp : new KisBalanceResponse(Collections.emptyList(), Collections.emptyList());
    }

    /** KIS OAuth 토큰 발급 및 캐시 관리 (5분 버퍼 포함). */
    private String getKisToken(String appKey, String appSecret, String tradingMode) {
        KisTokenInfo cached = tokenCache.get(appKey);
        if (cached != null && System.currentTimeMillis() < cached.expiryTimeMs - 300_000) {
            return cached.token;
        }

        // KIS OAuth 토큰 발급은 모의/실전 상관없이 항상 실전 도메인(9443)을 사용한다.
        KisTokenResponse resp = restClient.post()
                .uri(KIS_LIVE_BASE + KIS_TOKEN_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "grant_type", "client_credentials",
                        "appkey",     appKey,
                        "appsecret",  appSecret
                ))
                .retrieve()
                .body(KisTokenResponse.class);

        if (resp == null || resp.accessToken() == null) {
            throw new RuntimeException("KIS 토큰 발급 실패: 응답이 비어 있습니다");
        }

        long expiryMs = System.currentTimeMillis()
                + (resp.expiresIn() != null ? resp.expiresIn() * 1_000 : 86_400_000L);
        tokenCache.put(appKey, new KisTokenInfo(resp.accessToken(), expiryMs));
        return resp.accessToken();
    }

    private void validateKisApiKey(String appKey, String appSecret, String tradingMode) {
        try {
            getKisToken(appKey, appSecret, tradingMode);
            log.info("KIS API key validation succeeded for mode: {}", tradingMode);
        } catch (org.springframework.web.client.RestClientResponseException e) {
            log.warn("KIS API key validation failed (Status {}): {}", e.getStatusCode(), e.getResponseBodyAsString());
            throw new BusinessException(BrokerErrorCode.KIS_API_VALIDATION_FAILED);
        } catch (Exception e) {
            log.warn("KIS API key validation failed (Unknown): {}", e.getMessage());
            throw new BusinessException(BrokerErrorCode.KIS_API_VALIDATION_FAILED);
        }
    }

    private String getBaseUrl(String mode) {
        return "PAPER".equalsIgnoreCase(mode) ? KIS_PAPER_BASE : KIS_LIVE_BASE;
    }

    private String toUpperMode(String mode) {
        String upper = mode.toUpperCase();
        if (!VALID_MODES.contains(upper)) {
            throw new BusinessException(BrokerErrorCode.INVALID_TRADING_MODE);
        }
        return upper;
    }

    // ── 숫자 파싱 헬퍼 ────────────────────────────────────────

    private static long parseLong(String value) {
        if (value == null || value.isBlank()) return 0L;
        try { return (long) Double.parseDouble(value.trim()); }
        catch (NumberFormatException e) { return 0L; }
    }

    private static double parseDouble(String value) {
        if (value == null || value.isBlank()) return 0.0;
        try { return Double.parseDouble(value.trim()); }
        catch (NumberFormatException e) { return 0.0; }
    }

    /** null-safe 문자열 변환 (KIS 응답 필드가 null일 경우 빈 문자열 반환). */
    private static String nvl(String value) {
        return value != null ? value : "";
    }
}