package com.atm.integration.kis.client;

import com.atm.integration.kis.auth.KisTokenManager;
import com.atm.integration.kis.config.KisProperties;
import com.atm.integration.kis.dto.response.KisInvestorTrendItem;
import com.atm.integration.kis.dto.response.KisInvestorTrendResponse;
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
public class KisInvestorTrendClient {

    private static final String TR_ID = "FHKST01010900";
    private static final String TOKEN_EXPIRED_MSG_CODE = "EGW00123";
    private static final int TOKEN_RETRY_ATTEMPTS = 2;

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final KisRateLimiter kisRateLimiter;
    private final RestClient restClient;

    public List<KisInvestorTrendItem> getInvestorTrends(String stockCode) {
        return getInvestorTrends(stockCode, "J");
    }

    public List<KisInvestorTrendItem> getInvestorTrends(String stockCode, String marketDivCode) {
        String safeMarketDivCode = (marketDivCode == null || marketDivCode.isBlank()) ? "J" : marketDivCode;

        for (int attempt = 1; attempt <= TOKEN_RETRY_ATTEMPTS; attempt++) {
            kisRateLimiter.acquire();
            try {
                KisInvestorTrendResponse response = restClient.get()
                        .uri(kisProperties.getBaseUrl()
                                        + "/uapi/domestic-stock/v1/quotations/inquire-investor"
                                        + "?FID_COND_MRKT_DIV_CODE={marketDivCode}"
                                        + "&FID_INPUT_ISCD={code}",
                                safeMarketDivCode,
                                stockCode)
                        .header("authorization", "Bearer " + tokenManager.getAccessToken(attempt > 1))
                        .header("appkey", kisProperties.getKey())
                        .header("appsecret", kisProperties.getSecret())
                        .header("tr_id", TR_ID)
                        .retrieve()
                        .body(KisInvestorTrendResponse.class);

                if (response == null || response.getOutput() == null) {
                    return new ArrayList<>();
                }

                if (!"0".equals(response.getRt_cd())) {
                    if (attempt < TOKEN_RETRY_ATTEMPTS
                            && isTokenExpiredResponse(response.getMsg_cd(), response.getMsg1())) {
                        log.warn(
                                "[KisInvestorTrendClient] token expired from response. invalidating token and retrying - symbol={}, marketDivCode={}, attempt={}/{}",
                                stockCode,
                                safeMarketDivCode,
                                attempt,
                                TOKEN_RETRY_ATTEMPTS);
                        tokenManager.invalidateCachedToken();
                        continue;
                    }

                    log.warn("[KisInvestorTrendClient] KIS error code={} message={} symbol={} marketDivCode={}",
                            response.getMsg_cd(), response.getMsg1(), stockCode, safeMarketDivCode);
                    return new ArrayList<>();
                }

                return response.getOutput();
            } catch (RestClientResponseException e) {
                if (attempt < TOKEN_RETRY_ATTEMPTS && isTokenExpiredBody(e.getResponseBodyAsString())) {
                    log.warn(
                            "[KisInvestorTrendClient] token expired from HTTP response. invalidating token and retrying - symbol={}, marketDivCode={}, attempt={}/{}, status={}",
                            stockCode,
                            safeMarketDivCode,
                            attempt,
                            TOKEN_RETRY_ATTEMPTS,
                            e.getStatusCode());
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
