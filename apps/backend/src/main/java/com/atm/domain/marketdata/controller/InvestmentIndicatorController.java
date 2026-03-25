package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.dto.response.FinancialSummaryResponse;
import com.atm.domain.marketdata.dto.response.InvestmentIndicatorResponse;
import com.atm.domain.marketdata.dto.response.SupplyDemandPointDto;
import com.atm.domain.marketdata.service.MarketFinancialService;
import com.atm.domain.marketdata.service.MarketSupplyDemandService;
import com.atm.domain.marketdata.service.InvestmentIndicatorService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/market-data")
@RequiredArgsConstructor
public class InvestmentIndicatorController {

    private final InvestmentIndicatorService investmentIndicatorService;
    private final MarketFinancialService marketFinancialService;
    private final MarketSupplyDemandService marketSupplyDemandService;

    /**
     * 투자지표 조회 (2020~2026)
     * GET /api/market-data/symbols/{symbolId}/investment-indicators
     */
    @GetMapping("/symbols/{symbolId}/investment-indicators")
    public ApiResponse<InvestmentIndicatorResponse> getInvestmentIndicators(
            @PathVariable Long symbolId) {
        return ApiResponse.success(investmentIndicatorService.getInvestmentIndicators(symbolId));
    }

    /**
     * 재무 요약 조회
     * GET /api/market-data/symbols/{symbolId}/financials
     */
    @GetMapping("/symbols/{symbolId}/financials")
    public ApiResponse<FinancialSummaryResponse> getFinancialSummary(
            @PathVariable Long symbolId) {
        return ApiResponse.success(marketFinancialService.getFinancialSummary(symbolId));
    }

    /**
     * 수급 조회
     * GET /api/market-data/symbols/{symbolId}/supply-demand
     */
    @GetMapping("/symbols/{symbolId}/supply-demand")
    public ApiResponse<List<SupplyDemandPointDto>> getSupplyDemand(
            @PathVariable Long symbolId) {
        return ApiResponse.success(marketSupplyDemandService.getSupplyDemand(symbolId));
    }
}
