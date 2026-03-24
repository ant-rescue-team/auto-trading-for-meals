package com.atm.integration.kis.client;

import com.atm.integration.kis.auth.KisTokenManager;
import com.atm.integration.kis.config.KisProperties;
import com.atm.integration.kis.dto.response.KisDailyPriceItem;
import com.atm.integration.kis.dto.response.KisDailyPriceResponse;
import com.atm.integration.kis.support.KisRateLimiter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisDailyPriceClient {

    private static final String TOKEN_EXPIRED_MSG_CODE = "EGW00123";
    private static final int TOKEN_RETRY_ATTEMPTS = 2;

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final KisRateLimiter kisRateLimiter;
    private final RestClient restClient;

    public List<KisDailyPriceItem> getPrices(String stockCode, String beginDate, String endDate, String periodCode) {
        String trId = "FHKST03010100";
        for (int attempt = 1; attempt <= TOKEN_RETRY_ATTEMPTS; attempt++) {
            kisRateLimiter.acquire();
            try {
                KisDailyPriceResponse response = restClient.get()
                        .uri(kisProperties.getBaseUrl()
                                + "/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice"
                                + "?FID_COND_MRKT_DIV_CODE=J"
                                + "&FID_INPUT_ISCD={code}"
                                + "&FID_INPUT_DATE_1={from}"
                                + "&FID_INPUT_DATE_2={to}"
                                + "&FID_PERIOD_DIV_CODE={period}"
                                + "&FID_ORG_ADJ_PRC=0",
                                stockCode, beginDate, endDate, periodCode)
                        .header("authorization", "Bearer " + tokenManager.getAccessToken(attempt > 1))
                        .header("appkey", kisProperties.getKey())
                        .header("appsecret", kisProperties.getSecret())
                        .header("tr_id", trId)
                        .retrieve()
                        .body(KisDailyPriceResponse.class);

                if (response == null || response.getOutput2() == null) {
                    return new ArrayList<>();
                }

                if (!"0".equals(response.getRt_cd())) {
                    if (attempt < TOKEN_RETRY_ATTEMPTS
                            && isTokenExpiredResponse(response.getMsg_cd(), response.getMsg1())) {
                        log.warn("[KisDailyPriceClient] token expired from response. invalidating token and retrying - symbol={}, period={}, attempt={}/{}",
                                stockCode, periodCode, attempt, TOKEN_RETRY_ATTEMPTS);
                        tokenManager.invalidateCachedToken();
                        continue;
                    }

                    log.warn("[KisDailyPriceClient] KIS error code={} message={} symbol={} period={}",
                            response.getMsg_cd(), response.getMsg1(), stockCode, periodCode);
                    return new ArrayList<>();
                }

                return response.getOutput2();
            } catch (RestClientResponseException e) {
                if (attempt < TOKEN_RETRY_ATTEMPTS && isTokenExpiredBody(e.getResponseBodyAsString())) {
                    log.warn("[KisDailyPriceClient] token expired from HTTP response. invalidating token and retrying - symbol={}, period={}, attempt={}/{}, status={}",
                            stockCode, periodCode, attempt, TOKEN_RETRY_ATTEMPTS, e.getStatusCode());
                    tokenManager.invalidateCachedToken();
                    continue;
                }
                throw e;
            }
        }

        return new ArrayList<>();
    }

    private boolean isTokenExpiredResponse(String msgCd, String msg1) {
        if (msgCd != null && TOKEN_EXPIRED_MSG_CODE.equalsIgnoreCase(msgCd.trim())) {
            return true;
        }
        if (msg1 == null) {
            return false;
        }
        return msg1.contains("기간이 만료된 token") || msg1.toLowerCase().contains("expired token");
    }

    private boolean isTokenExpiredBody(String body) {
        if (body == null || body.isBlank()) {
            return false;
        }
        return body.contains(TOKEN_EXPIRED_MSG_CODE)
                || body.contains("기간이 만료된 token")
                || body.toLowerCase().contains("expired token");
    }
}
