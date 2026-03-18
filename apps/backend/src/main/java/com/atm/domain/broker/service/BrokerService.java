package com.atm.domain.broker.service;

import com.atm.domain.broker.dto.request.BrokerKeyRegisterRequest;
import com.atm.domain.broker.dto.response.BrokerKeyStatusResponse;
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

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BrokerService {

    private static class KisTokenInfo {
        String token;
        long expiryTimeMs;
        KisTokenInfo(String token, long expiryTimeMs) {
            this.token = token;
            this.expiryTimeMs = expiryTimeMs;
        }
    }

    private final java.util.Map<String, KisTokenInfo> tokenCache = new java.util.concurrent.ConcurrentHashMap<>();

    private static final String KIS_TOKEN_PATH = "/oauth2/tokenP";
    private static final String DEFAULT_BROKER = "KIS";
    private static final Set<String> VALID_TRADING_MODES = Set.of("PAPER", "LIVE");

    private final UserBrokerKeyRepository userBrokerKeyRepository;
    private final RestClient restClient;

    /**
     * KIS API 키 검증 후 저장 (upsert).
     * POST /oauth2/tokenP 로 토큰 발급을 시도하여 키 유효성을 검증한다.
     */
    @Transactional
    public void registerKey(Long userId, BrokerKeyRegisterRequest request) {
        String tradingMode = request.tradingMode().toUpperCase();
        if (!VALID_TRADING_MODES.contains(tradingMode)) {
            throw new BusinessException(BrokerErrorCode.INVALID_TRADING_MODE);
        }

        // 1. KIS API로 키 유효성 검증
        validateKisApiKey(request.appKey(), request.appSecret(), tradingMode);

        // 2. 기존 키가 있으면 업데이트, 없으면 새로 생성 (upsert)
        UserBrokerKey brokerKey = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, tradingMode)
                .map(existing -> {
                    existing.updateKeys(request.appKey(), request.appSecret(), request.accountNumber());
                    return existing;
                })
                .orElseGet(() -> UserBrokerKey.builder()
                        .userId(userId)
                        .broker(DEFAULT_BROKER)
                        .tradingMode(tradingMode)
                        .appKey(request.appKey())
                        .appSecret(request.appSecret())
                        .accountNo(request.accountNumber())
                        .build());

        userBrokerKeyRepository.save(brokerKey);
        log.info("Broker key registered for userId={}, mode={}", userId, tradingMode);
    }

    /**
     * KIS API 키 연동 해제 (삭제)
     */
    @Transactional
    public void deleteKey(Long userId, String tradingMode) {
        String mode = tradingMode.toUpperCase();
        if (!VALID_TRADING_MODES.contains(mode)) {
            throw new BusinessException(BrokerErrorCode.INVALID_TRADING_MODE);
        }
        
        userBrokerKeyRepository.findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
            .ifPresentOrElse(
                key -> {
                    userBrokerKeyRepository.delete(key);
                    log.info("Broker key deleted for userId={}, mode={}", userId, mode);
                },
                () -> {
                    throw new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND);
                }
            );
    }

    /**
     * 해당 모드의 연동 상태 조회.
     */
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

    /**
     * KIS Open API /oauth2/tokenP 를 호출하여 appKey + appSecret 유효성을 검증한다.
     * 토큰 발급이 성공하면 키가 유효한 것으로 판단한다.
     */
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

    private String getKisToken(String appKey, String appSecret, String tradingMode) {
        KisTokenInfo cached = tokenCache.get(appKey);
        // Add a 5-minute buffer to expiry
        if (cached != null && System.currentTimeMillis() < cached.expiryTimeMs - 300000) {
            return cached.token;
        }

        Map<String, String> body = Map.of(
                "grant_type", "client_credentials",
                "appkey", appKey,
                "appsecret", appSecret
        );

        // KIS OAuth 토큰 발급은 모의/실전 상관없이 항상 실전 도메인(9443)을 사용해야 합니다.
        String tokenBaseUrl = "https://openapi.koreainvestment.com:9443";

        Map<String, Object> response = restClient.post()
                .uri(tokenBaseUrl + KIS_TOKEN_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(Map.class);

        if (response != null && response.containsKey("access_token")) {
            String token = (String) response.get("access_token");
            Number expiresIn = (Number) response.get("expires_in");
            long expiryTimeMs = System.currentTimeMillis() + (expiresIn != null ? expiresIn.longValue() * 1000 : 86400000L);
            tokenCache.put(appKey, new KisTokenInfo(token, expiryTimeMs));
            return token;
        }
        throw new RuntimeException("Failed to get access token");
    }

    private String getBaseUrl(String tradingMode) {
        return "PAPER".equalsIgnoreCase(tradingMode)
                ? "https://openapivts.koreainvestment.com:29443"
                : "https://openapi.koreainvestment.com:9443";
    }

    /**
     * KIS API 호출하여 예수금 조회
     */
    public com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse getAccountBalance(Long userId, String tradingMode) {
        String mode = tradingMode.toUpperCase();
        UserBrokerKey brokerKey = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .orElseThrow(() -> new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND));

        String token = getKisToken(brokerKey.getAppKey(), brokerKey.getAppSecret(), mode);
        String trId = "PAPER".equalsIgnoreCase(mode) ? "VTTC8908R" : "TTTC8908R";
        
        String accountNo = brokerKey.getAccountNo();
        String cano = accountNo.length() >= 8 ? accountNo.substring(0, 8) : accountNo;
        String prdtCd = accountNo.contains("-") ? accountNo.split("-")[1] : "01";

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host(getBaseUrl(mode).replace("https://", "").split(":")[0])
                            .port(Integer.parseInt(getBaseUrl(mode).split(":")[2]))
                            .path("/uapi/domestic-stock/v1/trading/inquire-psbl-order")
                            .queryParam("CANO", cano)
                            .queryParam("ACNT_PRDT_CD", prdtCd)
                            .queryParam("PDNO", "")
                            .queryParam("ORD_UNPR", "")
                            .queryParam("ORD_DVSN", "00")
                            .queryParam("CMA_EVLU_AMT_ICLD_YN", "N")
                            .queryParam("OVRS_ICLD_YN", "N")
                            .build())
                    .header("authorization", "Bearer " + token)
                    .header("appkey", brokerKey.getAppKey())
                    .header("appsecret", brokerKey.getAppSecret())
                    .header("tr_id", trId)
                    .retrieve()
                    .body(Map.class);

            if (response != null && response.containsKey("output")) {
                @SuppressWarnings("unchecked")
                Map<String, Object> output = (Map<String, Object>) response.get("output");
                Object balanceObj = output.get("ord_psbl_cash"); // 주문가능현금 (예수금)
                if (balanceObj != null) {
                    return new com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse(balanceObj.toString());
                }
            }
            return new com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse("0");
        } catch (org.springframework.web.client.RestClientResponseException e) {
            log.error("Failed to get account balance. KIS API Response: {}", e.getResponseBodyAsString());
            return new com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse("-");
        } catch (Exception e) {
            log.error("Failed to get account balance. Exception: {}", e.getMessage(), e);
            return new com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse("-");
        }
    }

    /**
     * KIS API 잔고 조회 (inquire-balance)
     * 총 평가금액 / 예수금 / 오늘 손익 / 손익률을 반환한다.
     *
     * <pre>
     * TR_ID:
     *   - 모의투자(PAPER): VTTC8434R
     *   - 실전투자(LIVE):  TTTC8434R
     *
     * 주요 output2 필드:
     *   - dnca_tot_amt      : 예수금 총금액
     *   - tot_evlu_amt      : 총 평가금액 (예수금 + 주식 평가액)
     *   - scts_evlu_amt     : 주식 평가금액
     *   - evlu_pfls_smtl_amt: 평가 손익 합계액 (오늘 기준 미실현손익)
     *   - asst_icdc_erng_rt : 자산 증감 수익률 (오늘 수익률 %)
     * </pre>
     *
     * @param userId      인증된 사용자 ID
     * @param tradingMode "PAPER" or "LIVE"
     * @return KIS 잔고 요약 Raw 데이터 Map (output2 기준)
     * @throws BusinessException BROKER_KEY_NOT_FOUND - KIS 키 미등록 시
     * @throws RuntimeException  KIS API 호출 실패 시
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> getKisBalanceSummary(Long userId, String tradingMode) {
        String mode = tradingMode.toUpperCase();
        UserBrokerKey brokerKey = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .orElseThrow(() -> new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND));

        String token = getKisToken(brokerKey.getAppKey(), brokerKey.getAppSecret(), mode);

        // KIS TR_ID: 모의(VTTC8434R) / 실전(TTTC8434R)
        String trId = "PAPER".equalsIgnoreCase(mode) ? "VTTC8434R" : "TTTC8434R";

        String accountNo = brokerKey.getAccountNo();
        String cano    = accountNo.length() >= 8 ? accountNo.substring(0, 8) : accountNo;
        String prdtCd  = accountNo.contains("-") ? accountNo.split("-")[1] : "01";

        String baseUrl = getBaseUrl(mode);
        String host    = baseUrl.replace("https://", "").split(":")[0];
        int    port    = Integer.parseInt(baseUrl.split(":")[2]);

        log.info("[Dashboard] KIS inquire-balance 호출 시작 - userId={}, mode={}", userId, mode);

        Map<String, Object> response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .scheme("https")
                        .host(host)
                        .port(port)
                        .path("/uapi/domestic-stock/v1/trading/inquire-balance")
                        .queryParam("CANO", cano)
                        .queryParam("ACNT_PRDT_CD", prdtCd)
                        .queryParam("AFHR_FLPR_YN", "N")      // 시간외단일가 여부
                        .queryParam("OFL_YN", "")             // 오프라인 여부
                        .queryParam("INQR_DVSN", "02")        // 조회구분 02=종목별
                        .queryParam("UNPR_DVSN", "01")        // 단가구분
                        .queryParam("FUND_STTL_ICLD_YN", "N") // 펀드결제 포함여부
                        .queryParam("FNCG_AMT_AUTO_RDPT_YN", "N")
                        .queryParam("PRCS_DVSN", "00")        // 처리구분
                        .queryParam("CTX_AREA_FK100", "")     // 연속조회 검색조건
                        .queryParam("CTX_AREA_NK100", "")     // 연속조회 키
                        .build())
                .header("authorization", "Bearer " + token)
                .header("appkey", brokerKey.getAppKey())
                .header("appsecret", brokerKey.getAppSecret())
                .header("tr_id", trId)
                .retrieve()
                .body(Map.class);

        if (response == null) {
            log.warn("[Dashboard] KIS inquire-balance 응답 null - userId={}", userId);
            return Map.of();
        }

        // output2: 계좌 총괄 요약 (output1은 종목별 상세)
        Object output2Raw = response.get("output2");
        if (output2Raw instanceof java.util.List<?> list && !list.isEmpty()) {
            log.info("[Dashboard] KIS inquire-balance 성공 - userId={}", userId);
            return (Map<String, Object>) list.get(0);
        }

        log.warn("[Dashboard] KIS inquire-balance output2 없음 - userId={}, response={}", userId, response);
        return Map.of();
    }

    /**
     * 대시보드용 계좌 요약 조회
     * getKisBalanceSummary() 결과를 프론트엔드 친화적인 DTO로 변환한다.
     *
     * <pre>
     * 반환 항목:
     *   deposit      - 예수금    (dnca_tot_amt)
     *   stockValue   - 나의 투자 (scts_evlu_amt)
     *   totalAsset   - 총 자산   (tot_evlu_amt)
     *   todayPnl     - 오늘 손익 (evlu_pfls_smtl_amt)
     *   todayPnlRate - 오늘 수익률% (asst_icdc_erng_rt)
     *   tradingMode  - PAPER or LIVE
     * </pre>
     */
    public com.atm.domain.broker.dto.response.BrokerBalanceSummaryResponse getBalanceSummary(
            Long userId, String tradingMode) {

        String mode = tradingMode.toUpperCase();
        Map<String, Object> output2 = getKisBalanceSummary(userId, mode);

        if (output2.isEmpty()) {
            return new com.atm.domain.broker.dto.response.BrokerBalanceSummaryResponse(
                    "0", "0", "0", "0", "0", mode);
        }

        String deposit      = Objects.toString(output2.get("dnca_tot_amt"),       "0");
        String stockValue   = Objects.toString(output2.get("scts_evlu_amt"),      "0");
        String totalAsset   = Objects.toString(output2.get("tot_evlu_amt"),       "0");
        String todayPnl     = Objects.toString(output2.get("evlu_pfls_smtl_amt"), "0");
        String todayPnlRate = Objects.toString(output2.get("asst_icdc_erng_rt"),  "0");

        return new com.atm.domain.broker.dto.response.BrokerBalanceSummaryResponse(
                deposit, stockValue, totalAsset, todayPnl, todayPnlRate, mode);
    }
}
