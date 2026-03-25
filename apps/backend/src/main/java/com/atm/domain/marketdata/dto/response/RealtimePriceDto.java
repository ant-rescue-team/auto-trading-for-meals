package com.atm.domain.marketdata.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RealtimePriceDto {
    private String symbol;
    private String businessDate;
    private String tradeTime;
    private String currentPrice;
    private String changeRate;
    private String changeAmount;
    private String changeSign;
    private String accumulatedVolume;
    private String accumulatedTradeValue;
    private String marketCap;
    private String per;
    private String pbr;
    private String eps;
    private String foreignOwnershipPct;
    private String updatedAt;
}
