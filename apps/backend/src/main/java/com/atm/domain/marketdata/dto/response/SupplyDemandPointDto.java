package com.atm.domain.marketdata.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@Builder
@AllArgsConstructor
public class SupplyDemandPointDto {
    private final String tradeDate;
    private final Long foreignNetQty;
    private final Long institutionNetQty;
    private final Long individualNetQty;
    private final BigDecimal foreignNetAmountEok;
    private final BigDecimal institutionNetAmountEok;
    private final BigDecimal individualNetAmountEok;
}
