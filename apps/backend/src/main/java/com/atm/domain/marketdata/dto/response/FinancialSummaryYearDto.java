package com.atm.domain.marketdata.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@Builder
@AllArgsConstructor
public class FinancialSummaryYearDto {
    private final int fiscalYear;
    private final BigDecimal revenue;
    private final BigDecimal operatingIncome;
    private final BigDecimal netIncome;
    private final BigDecimal operatingMarginPct;
    private final BigDecimal roePct;
    private final BigDecimal debtRatioPct;
}
