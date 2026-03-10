package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.dto.response.InvestmentIndicatorResponse;
import com.atm.domain.marketdata.service.InvestmentIndicatorService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/market-data")
@RequiredArgsConstructor
public class InvestmentIndicatorController {

    private final InvestmentIndicatorService investmentIndicatorService;

    /**
     * 투자지표 조회 (2020~2026)
     * GET /api/market-data/symbols/{symbolId}/investment-indicators
     */
    @GetMapping("/symbols/{symbolId}/investment-indicators")
    public ApiResponse<InvestmentIndicatorResponse> getInvestmentIndicators(
            @PathVariable Long symbolId) {
        return ApiResponse.success(investmentIndicatorService.getInvestmentIndicators(symbolId));
    }
}
