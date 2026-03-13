package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.service.MarketDataFetchService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

@RestController
@RequestMapping("/api/market-data/collection")
@RequiredArgsConstructor
public class MarketDataCollectionController {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final MarketDataFetchService marketDataFetchService;
    @Value("${app.market-data.fetch.recent-minute-trading-days:2}")
    private int recentMinuteTradingDays = 2;

    @PostMapping("/fetch-all")
    public ApiResponse<String> fetchAllCandlesPost(@RequestParam(defaultValue = "1") Long startId) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        String end = LocalDate.now(KST).format(DATE_FMT);
        String begin = LocalDate.now(KST).minusYears(2).format(DATE_FMT);

        marketDataFetchService.fetchAll(begin, end, safeStartId);
        return ApiResponse.success("fetch-all started (begin=" + begin + ", end=" + end + ", startId=" + safeStartId + ")");
    }

    @PostMapping("/fetch-by-code")
    public ApiResponse<String> fetchCandlesByCode(@RequestParam String code) {
        LocalDate endDate = LocalDate.now(KST);
        LocalDate fromDate = endDate.minusYears(2);

        MarketDataFetchService.FetchCounts counts = marketDataFetchService.fetchByCode(code);
        return ApiResponse.success("code=" + code
                + " daily=" + counts.daily()
                + " weekly=" + counts.weekly()
                + " monthly=" + counts.monthly()
                + " (from=" + fromDate.format(DATE_FMT)
                + ", to=" + endDate.format(DATE_FMT) + ")");
    }

    @PostMapping("/fetch-min-all")
    public ApiResponse<String> fetchRecentMinuteAll(@RequestParam(defaultValue = "1") Long startId) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        marketDataFetchService.fetchRecentMinuteAll(safeStartId);
        return ApiResponse.success("fetch-min-all started (recentTradingDays="
                + Math.max(1, recentMinuteTradingDays)
                + ", startId=" + safeStartId + ")");
    }

    @PostMapping("/fetch-min-by-code")
    public ApiResponse<String> fetchRecentMinuteByCode(@RequestParam String code) {
        int saved = marketDataFetchService.fetchRecentMinuteByCode(code);
        return ApiResponse.success("code=" + code + " minuteSaved=" + saved
                + " (recentTradingDays=" + Math.max(1, recentMinuteTradingDays) + ")");
    }
}
