package com.atm.integration.kis.client;

import com.atm.integration.kis.auth.KisTokenManager;
import com.atm.integration.kis.config.KisProperties;
import com.atm.integration.kis.dto.response.KisIndexDailyPriceItem;
import com.atm.integration.kis.dto.response.KisIndexDailyPriceResponse;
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
public class KisIndexDailyPriceClient {

    private static final String PATH = "/uapi/domestic-stock/v1/quotations/inquire-daily-indexchartprice";
    private static final String TR_ID = "FHKUP03500100";

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final KisRateLimiter kisRateLimiter;
    private final RestClient restClient;

    public List<KisIndexDailyPriceItem> getPrices(String indexCode, String beginDate, String endDate, String periodCode) {
        kisRateLimiter.acquire();

        KisIndexDailyPriceResponse response = restClient.get()
                .uri(kisProperties.getBaseUrl()
                                + PATH
                                + "?FID_COND_MRKT_DIV_CODE=U"
                                + "&FID_INPUT_ISCD={code}"
                                + "&FID_INPUT_DATE_1={from}"
                                + "&FID_INPUT_DATE_2={to}"
                                + "&FID_PERIOD_DIV_CODE={period}",
                        indexCode, beginDate, endDate, periodCode)
                .header("authorization", "Bearer " + tokenManager.getAccessToken())
                .header("appkey", kisProperties.getKey())
                .header("appsecret", kisProperties.getSecret())
                .header("tr_id", TR_ID)
                .retrieve()
                .body(KisIndexDailyPriceResponse.class);

        if (response == null || response.getOutput2() == null) {
            return new ArrayList<>();
        }

        if (!"0".equals(response.getRt_cd())) {
            log.warn("[KisIndexDailyPriceClient] KIS error code={} message={} indexCode={} period={}",
                    response.getMsg_cd(), response.getMsg1(), indexCode, periodCode);
            return new ArrayList<>();
        }

        return response.getOutput2();
    }
}
