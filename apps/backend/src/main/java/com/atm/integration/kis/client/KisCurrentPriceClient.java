package com.atm.integration.kis.client;

import com.atm.integration.kis.auth.KisTokenManager;
import com.atm.integration.kis.config.KisProperties;
import com.atm.integration.kis.dto.response.KisCurrentPriceResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisCurrentPriceClient {

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final RestClient restClient;

    public KisCurrentPriceResponse getCurrentPrice(String symbol) {
        log.info("[KisCurrentPriceClient] Fetching current price for symbol: {}", symbol);

        return restClient.get()
                .uri(kisProperties.getBaseUrl()
                        + "/uapi/domestic-stock/v1/quotations/inquire-price?FID_COND_MRKT_DIV_CODE=J&FID_INPUT_ISCD={symbol}",
                        symbol)
                .header("authorization", "Bearer " + tokenManager.getAccessToken())
                .header("appkey", kisProperties.getKey())
                .header("appsecret", kisProperties.getSecret())
                .header("tr_id", "FHKST01010100")
                .retrieve()
                .body(KisCurrentPriceResponse.class);
    }
}
