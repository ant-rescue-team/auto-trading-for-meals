package com.atm.domain.marketdata.controller;

import com.atm.domain.marketdata.service.MarketDataFetchService;
import com.atm.domain.marketdata.service.MarketDataAnnualFundamentalSyncService;
import com.atm.domain.marketdata.service.MarketDataCollectionOrchestrationService;
import com.atm.domain.marketdata.service.MarketDataCommonIndexService;
import com.atm.domain.marketdata.service.MarketDataFundamentalSyncService;
import com.atm.domain.marketdata.service.MarketDataHalfFundamentalSyncService;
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
    private static final LocalDate DAILY_FETCH_FROM_DATE = LocalDate.of(2013, 1, 1);

    private final MarketDataFetchService marketDataFetchService;
    private final MarketDataAnnualFundamentalSyncService marketDataAnnualFundamentalSyncService;
    private final MarketDataCollectionOrchestrationService marketDataCollectionOrchestrationService;
    private final MarketDataCommonIndexService marketDataCommonIndexService;
    private final MarketDataHalfFundamentalSyncService marketDataHalfFundamentalSyncService;
    private final MarketDataFundamentalSyncService marketDataFundamentalSyncService;

    @Value("${app.market-data.fetch.recent-minute-trading-days:6}")
    private int recentMinuteTradingDays = 6;

    @PostMapping("/fetch-all/daily-candle")
    public ApiResponse<String> fetchAllDailyCandle(
            @RequestParam(defaultValue = "1") Long startId,
            @RequestParam(required = false) String anchorDate) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        LocalDate endDate = parseTradeDate(anchorDate);
        LocalDate fromDate = resolveDailyFetchFromDate(endDate);

        marketDataFetchService.fetchAll(fromDate.format(DATE_FMT), endDate.format(DATE_FMT), safeStartId);
        return ApiResponse.success("scope=all action=daily-candle from=" + fromDate.format(DATE_FMT)
                + " to=" + endDate.format(DATE_FMT)
                + " startId=" + safeStartId);
    }

    @PostMapping("/fetch-all/minute-candle")
    public ApiResponse<String> fetchAllMinuteCandle(@RequestParam(defaultValue = "1") Long startId) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        marketDataFetchService.fetchRecentMinuteAll(safeStartId);
        return ApiResponse.success("scope=all action=minute-candle startId=" + safeStartId
                + " recentTradingDays=" + Math.max(1, recentMinuteTradingDays));
    }

    @PostMapping("/fetch-all/fundamental_annual")
    public ApiResponse<MarketDataAnnualFundamentalSyncService.AnnualHistorySyncResult> fetchAllFundamentalAnnual(
            @RequestParam(defaultValue = "1") Long startId,
            @RequestParam(required = false) String anchorDate) {
        return ApiResponse.success(
                marketDataAnnualFundamentalSyncService.collectSixYearsForActiveSymbols(
                        startId,
                        parseTradeDate(anchorDate)));
    }

    @PostMapping("/fetch-all/fundamental_half")
    public ApiResponse<MarketDataHalfFundamentalSyncService.HalfHistorySyncResult> fetchAllFundamentalHalf(
            @RequestParam(defaultValue = "1") Long startId,
            @RequestParam(required = false) String anchorDate) {
        return ApiResponse.success(
                marketDataHalfFundamentalSyncService.collectFiveYearsForActiveSymbols(
                        startId,
                        parseTradeDate(anchorDate)));
    }

    @PostMapping("/fetch-all/fundamental_daily")
    public ApiResponse<MarketDataFundamentalSyncService.IndicatorHistorySyncResult> fetchAllFundamentalDaily(
            @RequestParam(defaultValue = "1") Long startId,
            @RequestParam(required = false) String anchorDate) {
        return ApiResponse.success(
                marketDataFundamentalSyncService.collectTwoYearsForActiveSymbols(startId, parseTradeDate(anchorDate)));
    }

    @PostMapping("/fetch-all/all")
    public ApiResponse<CollectAllByStartIdResult> fetchAllRequired(
            @RequestParam(defaultValue = "1") Long startId,
            @RequestParam(required = false) String anchorDate) {
        MarketDataCollectionOrchestrationService.CollectAllOrchestrationResult orchestrationResult =
                marketDataCollectionOrchestrationService.collectAllBySymbol(startId, parseTradeDate(anchorDate));

        return ApiResponse.success(toCollectAllByStartIdResult(orchestrationResult));
    }

    @PostMapping("/fetch-all/all-1y")
    public ApiResponse<CollectAllByStartIdResult> fetchAllRequiredOneYear(
            @RequestParam(defaultValue = "1") Long startId,
            @RequestParam(required = false) String anchorDate) {
        MarketDataCollectionOrchestrationService.CollectAllOrchestrationResult orchestrationResult =
                marketDataCollectionOrchestrationService.collectOneYearBySymbol(startId, parseTradeDate(anchorDate));

        return ApiResponse.success(toCollectAllByStartIdResult(orchestrationResult));
    }

    @PostMapping("/fetch-common-index/daily-candle")
    public ApiResponse<FetchCommonIndexDailyResult> fetchCommonIndexDailyCandle(
            @RequestParam(required = false) String anchorDate) {
        LocalDate endDate = parseTradeDate(anchorDate);
        LocalDate fromDate = resolveDailyFetchFromDate(endDate);
        return ApiResponse.success(new FetchCommonIndexDailyResult(
                fromDate.toString(),
                endDate.toString(),
                marketDataCommonIndexService.ensureCommonIndexDailyCandles(fromDate, endDate)
        ));
    }

    @PostMapping("/fetch-by-symbol-id/daily-candle")
    public ApiResponse<String> fetchBySymbolIdDailyCandle(
            @RequestParam Long symbolId,
            @RequestParam(required = false) String anchorDate) {
        LocalDate endDate = parseTradeDate(anchorDate);
        LocalDate fromDate = resolveDailyFetchFromDate(endDate);
        MarketDataFetchService.FetchCounts counts = marketDataFetchService.fetchBySymbolId(symbolId, fromDate, endDate);
        return ApiResponse.success("scope=symbolId action=daily-candle symbolId=" + symbolId
                + " daily=" + counts.daily()
                + " weekly=" + counts.weekly()
                + " monthly=" + counts.monthly()
                + " from=" + fromDate.format(DATE_FMT)
                + " to=" + endDate.format(DATE_FMT));
    }

    @PostMapping("/fetch-by-symbol-id/minute-candle")
    public ApiResponse<String> fetchBySymbolIdMinuteCandle(@RequestParam Long symbolId) {
        int saved = marketDataFetchService.fetchRecentMinuteBySymbolId(symbolId);
        return ApiResponse.success(
                "scope=symbolId action=minute-candle symbolId=" + symbolId
                        + " minuteSaved=" + saved
                        + " recentTradingDays=" + Math.max(1, recentMinuteTradingDays));
    }

    @PostMapping("/fetch-by-symbol-id/fundamental_annual")
    public ApiResponse<MarketDataAnnualFundamentalSyncService.AnnualHistorySyncResult> fetchBySymbolIdFundamentalAnnual(
            @RequestParam Long symbolId,
            @RequestParam(required = false) String anchorDate) {
        return ApiResponse.success(
                marketDataAnnualFundamentalSyncService.collectSixYearsForSingleSymbolId(symbolId, parseTradeDate(anchorDate)));
    }

    @PostMapping("/fetch-by-symbol-id/fundamental_half")
    public ApiResponse<MarketDataHalfFundamentalSyncService.HalfHistorySyncResult> fetchBySymbolIdFundamentalHalf(
            @RequestParam Long symbolId,
            @RequestParam(required = false) String anchorDate) {
        return ApiResponse.success(
                marketDataHalfFundamentalSyncService.collectFiveYearsForSingleSymbolId(symbolId, parseTradeDate(anchorDate)));
    }

    @PostMapping("/fetch-by-symbol-id/fundamental_daily")
    public ApiResponse<MarketDataFundamentalSyncService.IndicatorHistorySyncResult> fetchBySymbolIdFundamentalDaily(
            @RequestParam Long symbolId,
            @RequestParam(required = false) String anchorDate) {
        return ApiResponse.success(
                marketDataFundamentalSyncService.collectTwoYearsForSingleSymbolId(symbolId, parseTradeDate(anchorDate)));
    }

    @PostMapping("/fetch-by-symbol-id/all")
    public ApiResponse<CollectBySymbolIdRequiredResult> fetchBySymbolIdAll(
            @RequestParam Long symbolId,
            @RequestParam(required = false) String anchorDate) {
        LocalDate endDate = parseTradeDate(anchorDate);
        LocalDate fromDate = resolveDailyFetchFromDate(endDate);
        MarketDataFetchService.FetchCounts candleCounts = marketDataFetchService.fetchBySymbolId(symbolId, fromDate, endDate);
        int minuteSaved = marketDataFetchService.fetchRecentMinuteBySymbolId(symbolId);
        MarketDataAnnualFundamentalSyncService.AnnualHistorySyncResult annualResult =
                marketDataAnnualFundamentalSyncService.collectSixYearsForSingleSymbolId(symbolId, endDate);
        MarketDataHalfFundamentalSyncService.HalfHistorySyncResult halfResult =
                marketDataHalfFundamentalSyncService.collectFiveYearsForSingleSymbolId(symbolId, endDate);
        MarketDataFundamentalSyncService.IndicatorHistorySyncResult snapshotResult =
                marketDataFundamentalSyncService.collectTwoYearsForSingleSymbolId(symbolId, endDate);

        return ApiResponse.success(new CollectBySymbolIdRequiredResult(
                symbolId,
                fromDate.toString(),
                endDate.toString(),
                candleCounts,
                minuteSaved,
                annualResult,
                halfResult,
                snapshotResult));
    }

    private LocalDate parseTradeDate(String tradeDate) {
        if (tradeDate == null || tradeDate.isBlank()) {
            return LocalDate.now(KST);
        }
        return LocalDate.parse(tradeDate, DATE_FMT);
    }

    private LocalDate resolveDailyFetchFromDate(LocalDate endDate) {
        if (endDate == null) {
            return DAILY_FETCH_FROM_DATE;
        }
        return endDate.isBefore(DAILY_FETCH_FROM_DATE) ? endDate : DAILY_FETCH_FROM_DATE;
    }

    private CollectAllByStartIdResult toCollectAllByStartIdResult(
            MarketDataCollectionOrchestrationService.CollectAllOrchestrationResult orchestrationResult) {
        return new CollectAllByStartIdResult(
                orchestrationResult.startId(),
                orchestrationResult.fromDate().toString(),
                orchestrationResult.toDate().toString(),
                orchestrationResult.annualResult(),
                orchestrationResult.halfResult(),
                orchestrationResult.dailyResult());
    }

    public record CollectAllByStartIdResult(
            Long startId,
            String fromDate,
            String toDate,
            MarketDataAnnualFundamentalSyncService.AnnualHistorySyncResult annual5y,
            MarketDataHalfFundamentalSyncService.HalfHistorySyncResult half5y,
            MarketDataFundamentalSyncService.IndicatorHistorySyncResult snapshots2y) {
    }

    public record CollectBySymbolIdRequiredResult(
            Long symbolId,
            String fromDate,
            String toDate,
            MarketDataFetchService.FetchCounts candles2y,
            int minute5dSaved,
            MarketDataAnnualFundamentalSyncService.AnnualHistorySyncResult annual5y,
            MarketDataHalfFundamentalSyncService.HalfHistorySyncResult half5y,
            MarketDataFundamentalSyncService.IndicatorHistorySyncResult snapshots2y) {
    }

    public record FetchCommonIndexDailyResult(
            String fromDate,
            String toDate,
            java.util.List<MarketDataCommonIndexService.CommonIndexDailyFetchResult> results) {
    }
}
