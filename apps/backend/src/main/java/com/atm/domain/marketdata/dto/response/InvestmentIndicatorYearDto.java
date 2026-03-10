package com.atm.domain.marketdata.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@Builder
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.ALWAYS)
public class InvestmentIndicatorYearDto {

    private final int fiscalYear;
    private final boolean isEstimate;

    // Per-Share
    private final BigDecimal eps;
    private final BigDecimal bps;
    private final BigDecimal cps;
    private final BigDecimal sps;

    // Valuation
    private final BigDecimal per;
    private final BigDecimal pbr;
    private final BigDecimal pcr;
    private final BigDecimal psr;
    private final BigDecimal evEbitda;

    // Dividend
    private final BigDecimal dps;
    private final BigDecimal dividendYieldPct;
    private final BigDecimal payoutRatioPct;
}
