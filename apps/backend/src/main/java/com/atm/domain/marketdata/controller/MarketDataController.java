package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.dto.response.CandleDto;
import com.atm.domain.marketdata.service.MarketDataService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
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

    /**
     * 프론트엔드용 캔들 목록 조회
     * GET /api/market-data/symbols/{symbolId}/candles?timeframe=1D
     */
    @GetMapping("/symbols/{symbolId}/candles")
    public ResponseEntity<List<CandleDto>> getCandles(
            @PathVariable Long symbolId,
            @RequestParam(defaultValue = "1D") String timeframe) {
        return ResponseEntity.ok(marketDataService.getCandles(symbolId, timeframe));
    }
}