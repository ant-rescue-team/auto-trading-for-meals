package com.atm.integration.kis.client;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class KisOrderbookClient {

    public String getOrderbook(String symbol) {
        log.debug("[KisOrderbookClient] Orderbook API is not implemented yet: {}", symbol);
        throw new UnsupportedOperationException("KIS orderbook client is not implemented yet.");
    }
}
