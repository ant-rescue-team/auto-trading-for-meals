package com.atm.integration.kis.dto.request;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class KisDailyPriceRequest {
    String symbolCode;
    String beginDate;
    String endDate;
}
