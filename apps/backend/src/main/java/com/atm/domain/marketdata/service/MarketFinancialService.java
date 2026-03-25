package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.dto.response.FinancialSummaryResponse;
import com.atm.domain.marketdata.dto.response.FinancialSummaryYearDto;
import com.atm.domain.marketdata.entity.FundamentalsAnnual;
import com.atm.domain.marketdata.repository.FundamentalsAnnualRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MarketFinancialService {

    private static final int MAX_YEARS = 6;

    private final FundamentalsAnnualRepository fundamentalsAnnualRepository;

    @Transactional(readOnly = true)
    public FinancialSummaryResponse getFinancialSummary(Long symbolId) {
        List<FundamentalsAnnual> annuals =
                fundamentalsAnnualRepository.findByIdSymbolIdAndIdIsEstimateFalseOrderByIdFiscalYearAsc(symbolId);

        if (annuals.isEmpty()) {
            return new FinancialSummaryResponse(List.of());
        }

        int fromIndex = Math.max(0, annuals.size() - MAX_YEARS);
        List<FundamentalsAnnual> selected = annuals.subList(fromIndex, annuals.size());

        List<FinancialSummaryYearDto> years = new ArrayList<>(selected.size());
        for (FundamentalsAnnual annual : selected) {
            BigDecimal revenue = annual.getRevenue();
            BigDecimal operatingIncome = annual.getOperatingIncome();
            BigDecimal netIncome = annual.getNetIncome();
            BigDecimal totalEquity = annual.getTotalEquity();
            BigDecimal totalLiabilities = annual.getTotalLiabilities();

            years.add(FinancialSummaryYearDto.builder()
                    .fiscalYear(annual.getId().getFiscalYear())
                    .revenue(revenue)
                    .operatingIncome(operatingIncome)
                    .netIncome(netIncome)
                    .operatingMarginPct(safeDivPercent(operatingIncome, revenue))
                    .roePct(safeDivPercent(netIncome, totalEquity))
                    .debtRatioPct(safeDivPercent(totalLiabilities, totalEquity))
                    .build());
        }

        return new FinancialSummaryResponse(years);
    }

    private BigDecimal safeDivPercent(BigDecimal numerator, BigDecimal denominator) {
        if (numerator == null || denominator == null || denominator.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return numerator.multiply(BigDecimal.valueOf(100))
                .divide(denominator, 3, RoundingMode.HALF_UP);
    }
}
