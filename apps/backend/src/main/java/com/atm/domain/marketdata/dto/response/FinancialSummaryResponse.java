package com.atm.domain.marketdata.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

@Getter
@AllArgsConstructor
public class FinancialSummaryResponse {
    private final List<FinancialSummaryYearDto> years;
}
