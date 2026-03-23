package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.service.MarketDataAnnualFundamentalSyncService.AnnualHistorySyncResult;
import com.atm.domain.marketdata.service.MarketDataFundamentalSyncService.IndicatorHistorySyncResult;
import com.atm.domain.marketdata.service.MarketDataHalfFundamentalSyncService.HalfHistorySyncResult;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class MarketDataCollectionOrchestrationService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final LocalDate DAILY_FETCH_FROM_DATE = LocalDate.of(2013, 1, 1);

    private final SymbolRepository symbolRepository;
    private final MarketDataCommonIndexService marketDataCommonIndexService;
    private final MarketDataFetchService marketDataFetchService;
    private final MarketDataAnnualFundamentalSyncService marketDataAnnualFundamentalSyncService;
    private final MarketDataHalfFundamentalSyncService marketDataHalfFundamentalSyncService;
    private final MarketDataFundamentalSyncService marketDataFundamentalSyncService;

    public CollectAllOrchestrationResult collectAllBySymbol(Long startId, LocalDate anchorDate) {
        return collectAllBySymbolInternal(startId, anchorDate, false);
    }

    public CollectAllOrchestrationResult collectOneYearBySymbol(Long startId, LocalDate anchorDate) {
        return collectAllBySymbolInternal(startId, anchorDate, true);
    }

    private CollectAllOrchestrationResult collectAllBySymbolInternal(Long startId, LocalDate anchorDate, boolean oneYearOnly) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        LocalDate endDate = anchorDate == null ? LocalDate.now(KST) : anchorDate;
        LocalDate fromDate = resolveFromDate(endDate, oneYearOnly);

        marketDataCommonIndexService.ensureCommonIndexDailyCandles(fromDate, endDate);

        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);
        String scope = oneYearOnly ? "fetch-all/all-1y" : "fetch-all/all";
        log.info("[MarketDataCollectionOrchestration] {} start. startId={} symbols={} from={} to={}",
                scope, safeStartId, symbols.size(), fromDate, endDate);

        int annualTarget = 0;
        int annualSymbolsWithRows = 0;
        int annualRows = 0;
        int annualSkipped = 0;
        int annualFailed = 0;
        int annualApiCalls = 0;

        int halfTarget = 0;
        int halfSymbolsWithRows = 0;
        int halfRows = 0;
        int halfSkipped = 0;
        int halfFailed = 0;
        int halfApiCalls = 0;

        int dailyTarget = 0;
        int dailySymbolsWithRows = 0;
        int dailyRows = 0;
        int dailySkipped = 0;
        int dailyFailed = 0;

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                marketDataFetchService.fetchBySymbolId(symbol.getId(), fromDate, endDate);
                if (!oneYearOnly) {
                    marketDataFetchService.fetchRecentMinuteBySymbolId(symbol.getId());
                }

                AnnualHistorySyncResult annualResult = oneYearOnly
                        ? marketDataAnnualFundamentalSyncService.collectOneYearForSingleSymbolId(symbol.getId(), endDate)
                        : marketDataAnnualFundamentalSyncService.collectSixYearsForSingleSymbolId(symbol.getId(), endDate);
                annualTarget += annualResult.targetSymbols();
                annualSymbolsWithRows += annualResult.symbolsWithRows();
                annualRows += annualResult.annualRows();
                annualSkipped += annualResult.skipped();
                annualFailed += annualResult.failed();
                annualApiCalls += annualResult.apiCalls();

                HalfHistorySyncResult halfResult = oneYearOnly
                        ? emptyHalfHistorySyncResult(endDate)
                        : marketDataHalfFundamentalSyncService.collectFiveYearsForSingleSymbolId(symbol.getId(), endDate);
                halfTarget += halfResult.targetSymbols();
                halfSymbolsWithRows += halfResult.symbolsWithRows();
                halfRows += halfResult.halfRows();
                halfSkipped += halfResult.skipped();
                halfFailed += halfResult.failed();
                halfApiCalls += halfResult.apiCalls();

                IndicatorHistorySyncResult dailyResult = oneYearOnly
                        ? marketDataFundamentalSyncService.collectOneYearForSingleSymbolId(symbol.getId(), endDate)
                        : marketDataFundamentalSyncService.collectTwoYearsForSingleSymbolId(symbol.getId(), endDate);
                dailyTarget += dailyResult.targetSymbols();
                dailySymbolsWithRows += dailyResult.symbolsWithRows();
                dailyRows += dailyResult.snapshotRows();
                dailySkipped += dailyResult.skipped();
                dailyFailed += dailyResult.failed();

                log.debug("[MarketDataCollectionOrchestration] ({}/{}) symbolId={} code={} done",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode());
            } catch (Exception e) {
                log.warn("[MarketDataCollectionOrchestration] ({}/{}) symbolId={} code={} failed. message={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), e.getMessage());
            }
        }

        AnnualHistorySyncResult annualResult = new AnnualHistorySyncResult(
                endDate.getYear() - 5,
                endDate.getYear() - 1,
                annualTarget,
                annualSymbolsWithRows,
                annualRows,
                annualSkipped,
                annualFailed,
                annualApiCalls);

        HalfHistorySyncResult halfResult = new HalfHistorySyncResult(
                endDate.getYear() - 5,
                endDate.getYear() - 1,
                halfTarget,
                halfSymbolsWithRows,
                halfRows,
                halfSkipped,
                halfFailed,
                halfApiCalls);

        IndicatorHistorySyncResult dailyResult = new IndicatorHistorySyncResult(
                fromDate.toString(),
                endDate.toString(),
                dailyTarget,
                dailySymbolsWithRows,
                dailyRows,
                dailySkipped,
                dailyFailed);

        log.info("[MarketDataCollectionOrchestration] {} done. startId={} symbols={} annualRows={} halfRows={} snapshotRows={}",
                scope, safeStartId, symbols.size(), annualRows, halfRows, dailyRows);

        return new CollectAllOrchestrationResult(
                safeStartId,
                fromDate,
                endDate,
                annualResult,
                halfResult,
                dailyResult);
    }

    private HalfHistorySyncResult emptyHalfHistorySyncResult(LocalDate anchorDate) {
        int baseYear = (anchorDate == null ? LocalDate.now(KST) : anchorDate).getYear() - 1;
        return new HalfHistorySyncResult(
                baseYear,
                baseYear,
                0,
                0,
                0,
                0,
                0,
                0);
    }

    private LocalDate resolveFromDate(LocalDate endDate, boolean oneYearOnly) {
        if (endDate.isBefore(DAILY_FETCH_FROM_DATE)) {
            return endDate;
        }
        if (!oneYearOnly) {
            return DAILY_FETCH_FROM_DATE;
        }
        LocalDate oneYearAgo = endDate.minusYears(1);
        return oneYearAgo.isBefore(DAILY_FETCH_FROM_DATE) ? DAILY_FETCH_FROM_DATE : oneYearAgo;
    }

    public record CollectAllOrchestrationResult(
            Long startId,
            LocalDate fromDate,
            LocalDate toDate,
            AnnualHistorySyncResult annualResult,
            HalfHistorySyncResult halfResult,
            IndicatorHistorySyncResult dailyResult) {
    }
}
