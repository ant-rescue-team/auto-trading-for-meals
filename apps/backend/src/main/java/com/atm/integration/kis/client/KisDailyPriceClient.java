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

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisDailyPriceClient {

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final KisRateLimiter kisRateLimiter;
    private final RestClient restClient;

    public List<KisDailyPriceItem> getPrices(String stockCode, String beginDate, String endDate, String periodCode) {
        String trId = "FHKST03010100";
        kisRateLimiter.acquire();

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
                .header("authorization", "Bearer " + tokenManager.getAccessToken())
                .header("appkey", kisProperties.getKey())
                .header("appsecret", kisProperties.getSecret())
                .header("tr_id", trId)
                .retrieve()
                .body(KisDailyPriceResponse.class);

        if (response == null || response.getOutput2() == null) {
            return new ArrayList<>();
        }

        if (!"0".equals(response.getRt_cd())) {
            log.warn("[KisDailyPriceClient] KIS error code={} message={} symbol={} period={}",
                    response.getMsg_cd(), response.getMsg1(), stockCode, periodCode);
            return new ArrayList<>();
        }

        return response.getOutput2();
    }
}
