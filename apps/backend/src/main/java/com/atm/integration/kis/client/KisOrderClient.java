package com.atm.integration.kis.client;

import com.atm.integration.kis.dto.request.KisOrderRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class KisOrderClient {

    public String placeOrder(KisOrderRequest request) {
        log.debug("[KisOrderClient] Order API is not implemented yet: {}", request);
        throw new UnsupportedOperationException("KIS order client is not implemented yet.");
    }
}
