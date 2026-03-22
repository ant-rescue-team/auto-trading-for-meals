package com.atm.integration.kis.dto.request;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class KisOrderRequest {
    String accountNo;
    String tradingMode;
    String symbol;
    String side;
    long quantity;
    long price;
}
