package com.atm.integration.kis.client;

import com.atm.integration.kis.auth.KisTokenManager;
import com.atm.integration.kis.config.KisProperties;
import com.atm.integration.kis.dto.response.KisIndexPriceResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisIndexPriceClient {

    private static final String PATH = "/uapi/domestic-stock/v1/quotations/inquire-index-category-price";
    private static final String TR_ID = "FHPUP02140000";

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final RestClient restClient;

    public KisIndexPriceResponse getIndexPrice(String indexCode) {
        String marketClsCode = mapMarketClsCode(indexCode);
        log.info("[KisIndexPriceClient] Fetching index price. code={} marketCls={}", indexCode, marketClsCode);

        return restClient.get()
                .uri(kisProperties.getBaseUrl()
                        + PATH
                        + "?FID_COND_MRKT_DIV_CODE=U"
                        + "&FID_INPUT_ISCD={indexCode}"
                        + "&FID_COND_SCR_DIV_CODE=20214"
                        + "&FID_MRKT_CLS_CODE={marketClsCode}"
                        + "&FID_BLNG_CLS_CODE=0",
                        indexCode, marketClsCode)
                .header("authorization", "Bearer " + tokenManager.getAccessToken())
                .header("appkey", kisProperties.getKey())
                .header("appsecret", kisProperties.getSecret())
                .header("tr_id", TR_ID)
                .retrieve()
                .body(KisIndexPriceResponse.class);
    }

    private String mapMarketClsCode(String indexCode) {
        return switch (indexCode) {
            case "0001" -> "K";
            case "1001" -> "Q";
            case "2001" -> "K2";
            default -> "K";
        };
    }
}
