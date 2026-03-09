package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.dto.response.CandleDto;
import com.atm.domain.marketdata.service.MarketDataService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/market-data")
@RequiredArgsConstructor
public class MarketDataController {

    private final MarketDataService marketDataService;

    @GetMapping("/symbols/{symbolId}/candles")
    public ApiResponse<List<CandleDto>> getCandles(
            @PathVariable Long symbolId,
            @RequestParam(defaultValue = "1D") String timeframe) {
        return ApiResponse.success(marketDataService.getCandles(symbolId, timeframe));
    }
}
