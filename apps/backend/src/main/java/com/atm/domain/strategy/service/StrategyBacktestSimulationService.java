package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.MarketDataCommonSymbols;
import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.marketdata.repository.IndexCandleRepository;
import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.entity.StrategyBacktestEvent;
import com.atm.domain.strategy.entity.StrategyBacktestEventPosition;
import com.atm.domain.strategy.entity.StrategyBacktestReturn;
import com.atm.domain.strategy.entity.StrategyBacktestStock;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.repository.StrategyBacktestEventPositionRepository;
import com.atm.domain.strategy.repository.StrategyBacktestEventRepository;
import com.atm.domain.strategy.repository.StrategyBacktestReturnRepository;
import com.atm.domain.strategy.repository.StrategyBacktestStockRepository;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.user.service.UserNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class StrategyBacktestSimulationService {

    private static final int PROGRESS_LOG_INTERVAL_PERCENT = 10;
    private static final long SLOW_QUERY_LOG_THRESHOLD_MS = 200L;
    private static final int DEFAULT_SYMBOL_MARKET_DATA_LOOKBACK_DAYS = 400;

    private final CandleRepository candleRepository;
    private final IndexCandleRepository indexCandleRepository;
    private final StrategyRebalancePlanner strategyRebalancePlanner;
    private final StrategyExitService strategyExitService;
    private final StrategySizingService strategySizingService;
    private final StrategyBacktestEventRepository strategyBacktestEventRepository;
    private final StrategyBacktestEventPositionRepository strategyBacktestEventPositionRepository;
    private final StrategyBacktestStockRepository strategyBacktestStockRepository;
    private final StrategyBacktestReturnRepository strategyBacktestReturnRepository;
    private final StrategyBacktestProgressSseService strategyBacktestProgressSseService;
    private final UserNotificationService userNotificationService;

    public void simulateOneYear(StrategyBacktest backtest) {
        simulateOneYear(backtest, () -> Thread.currentThread().isInterrupted());
    }

    public void simulateOneYear(StrategyBacktest backtest, BacktestInterruptChecker interruptChecker) {
        long simulationStartNs = System.nanoTime();
        StrategyDraft draft = backtest.getStrategyDraft();
        throwIfInterrupted(backtest, null, interruptChecker);
        long tradingDateLoadStartNs = System.nanoTime();
        List<LocalDate> tradingDates = loadTradingDates(backtest.getStartDate(), backtest.getEndDate());
        long loadTradingDatesMs = elapsedMs(tradingDateLoadStartNs);
        log.info("[StrategyBacktest][PERF] phase=LOAD_TRADING_DATES backtestId={} strategyId={} tradingDays={} elapsedMs={}",
                backtest.getPublicId(),
                draft.getId(),
                tradingDates.size(),
                loadTradingDatesMs);
        if (tradingDates.isEmpty()) {
            backtest.markFailed(OffsetDateTime.now());
            strategyBacktestProgressSseService.publishProgress(
                    backtest,
                    "FAILED",
                    "거래일 데이터가 없어 백테스트를 진행할 수 없습니다.",
                    null,
                    0,
                    0
            );
            log.warn("[StrategyBacktest] no trading dates strategyId={} backtestId={} startDate={} endDate={}",
                    draft.getId(), backtest.getPublicId(), backtest.getStartDate(), backtest.getEndDate());
            return;
        }
        throwIfInterrupted(backtest, null, interruptChecker);

        long cleanupStartNs = System.nanoTime();
        strategyBacktestStockRepository.deleteByBacktest(backtest);
        strategyBacktestReturnRepository.deleteByBacktest(backtest);
        strategyBacktestEventRepository.deleteByBacktest(backtest);
        long cleanupMs = elapsedMs(cleanupStartNs);
        log.info("[StrategyBacktest][PERF] phase=CLEAN_PREVIOUS_RESULTS backtestId={} elapsedMs={}",
                backtest.getPublicId(),
                cleanupMs);

        long prepareStartNs = System.nanoTime();
        PortfolioState portfolio = new PortfolioState(backtest.getCapital());
        Map<Long, Symbol> tradedSymbols = new LinkedHashMap<>();
        Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache = new LinkedHashMap<>();
        Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache = new LinkedHashMap<>();
        Map<String, NavigableMap<LocalDate, Double>> benchmarkPriceCache = new LinkedHashMap<>();
        List<StrategyBacktestReturn> rows = new ArrayList<>();
        LocalDate firstTradingDate = tradingDates.get(0);
        LocalDate lastTradingDate = tradingDates.get(tradingDates.size() - 1);
        Set<LocalDate> snapshotDates = resolveMonthlySnapshotDates(tradingDates, backtest.getStartDate());
        StrategyExitRuleEvaluator.ExitRuleConfigs exitRuleConfigs = strategyExitService.resolveConfigs(draft);
        StrategySizingConfigResolver.SizingConfigs sizingConfigs = strategySizingService.resolveConfigs(draft);
        LocalDate symbolDataStartDate = resolveSymbolMarketDataStartDate(backtest.getStartDate(), sizingConfigs, exitRuleConfigs);
        MarketDataWindow marketDataWindow = new MarketDataWindow(symbolDataStartDate, backtest.getEndDate());
        int rebalanceCandidateLimit = Math.min(Math.max(backtest.getMaxHoldings() * 10, backtest.getMaxHoldings()), 200);
        long rankingDataPrepareStartNs = System.nanoTime();
        StrategySelectionService.PreparedRankingData preparedRankingData =
                strategyRebalancePlanner.prepareRankingData(draft, backtest.getStartDate(), backtest.getEndDate());
        long rankingDataPrepareMs = elapsedMs(rankingDataPrepareStartNs);
        log.info("[StrategyBacktest][PERF] phase=PREPARE_RANKING_DATA backtestId={} strategyId={} elapsedMs={} scopedSymbols={} candleSymbols={} candleRows={}",
                backtest.getPublicId(),
                draft.getId(),
                rankingDataPrepareMs,
                preparedRankingData.scopedSymbolCount(),
                preparedRankingData.candleSymbolCount(),
                preparedRankingData.candleRowCount());

        List<StrategySelectionService.CandidateSelection> initialRanked =
                strategyRebalancePlanner.rankCandidatesForInitialRebalance(
                        draft,
                        tradingDates.get(0),
                        rebalanceCandidateLimit,
                        Set.of(),
                        preparedRankingData
                );
        if (initialRanked.isEmpty()) {
            log.debug("[StrategyBacktest][INIT] no initial ranked candidates, start with cash strategyId={} backtestId={} startDate={} primaryPriority={}",
                    draft.getId(), backtest.getPublicId(), tradingDates.get(0), draft.getPrimaryBuyPriorityCode());
        } else {
            log.debug("[StrategyBacktest][INIT] ranked candidates backtestId={} date={} count={} topCodes={}",
                    backtest.getPublicId(),
                    tradingDates.get(0),
                    initialRanked.size(),
                    initialRanked.stream()
                            .limit(10)
                            .map(item -> item.symbol().getCode())
                            .collect(Collectors.joining(", ")));
        }
        long prepareMs = elapsedMs(prepareStartNs);
        log.info("[StrategyBacktest][PERF] phase=PREPARE_SIMULATION backtestId={} elapsedMs={} snapshotDates={} initialRanked={} rebalanceCandidateLimit={} exitRuleConfigured={} sizingConfigured={}",
                backtest.getPublicId(),
                prepareMs,
                snapshotDates.size(),
                initialRanked.size(),
                rebalanceCandidateLimit,
                exitRuleConfigs != null,
                sizingConfigs != null);
        log.info("[StrategyBacktest][PERF] phase=SYMBOL_DATA_WINDOW backtestId={} startDate={} endDate={}",
                backtest.getPublicId(),
                symbolDataStartDate,
                backtest.getEndDate());

        LocalDate nextRebalanceDate = tradingDates.get(0);
        long previousAsset = backtest.getCapital();
        long peakAsset = previousAsset;
        double maxDrawdown = 0.0;
        List<Double> dayReturns = new ArrayList<>();
        boolean firstRebalancePending = true;
        Double kospiBasePrice = resolveBenchmarkBasePrice(MarketDataCommonSymbols.KOSPI, backtest.getStartDate(), benchmarkPriceCache);
        Double kosdaqBasePrice = resolveBenchmarkBasePrice(MarketDataCommonSymbols.KOSDAQ, backtest.getStartDate(), benchmarkPriceCache);
        Long previousSnapshotAsset = backtest.getCapital();
        int totalTradingDays = tradingDates.size();
        int processedTradingDays = 0;
        int lastPublishedPercent = -1;
        int lastLoggedCheckpoint = 0;
        long exitEvaluationTotalNs = 0L;
        long rankingTotalNs = 0L;
        long rebalanceTotalNs = 0L;
        long snapshotPersistTotalNs = 0L;
        long assetCalculationTotalNs = 0L;
        long progressPublishTotalNs = 0L;
        boolean isStartDateTradingDay = backtest.getStartDate().equals(firstTradingDate);
        if (!isStartDateTradingDay) {
            rows.add(new StrategyBacktestReturn(
                    backtest,
                    backtest.getStartDate(),
                    backtest.getCapital(),
                    0.0,
                    0.0,
                    resolveBenchmarkReturn(MarketDataCommonSymbols.KOSPI, kospiBasePrice, backtest.getStartDate(), benchmarkPriceCache),
                    resolveBenchmarkReturn(MarketDataCommonSymbols.KOSDAQ, kosdaqBasePrice, backtest.getStartDate(), benchmarkPriceCache)
            ));
        }
        if (backtest.getStartDate().isBefore(firstTradingDate)) {
            long eventSnapshotStartNs = System.nanoTime();
            saveEventSnapshot(
                    backtest,
                    backtest.getStartDate(),
                    "BACKTEST_START",
                    null,
                    null,
                    portfolio,
                    tradedSymbols,
                    candleCache,
                    tradeValueCache,
                    marketDataWindow
            );
            snapshotPersistTotalNs += elapsedNanos(eventSnapshotStartNs);
        }
        if (kospiBasePrice == null || kosdaqBasePrice == null) {
            log.warn("[StrategyBacktest] benchmark base price missing backtestId={} kospiBase={} kosdaqBase={}",
                    backtest.getPublicId(), kospiBasePrice, kosdaqBasePrice);
        }

        long loopStartNs = System.nanoTime();
        for (LocalDate date : tradingDates) {
            throwIfInterrupted(backtest, date, interruptChecker);
            long exitStartNs = System.nanoTime();
            Set<Long> exitedIds = applyExitRules(
                    backtest,
                    date,
                    exitRuleConfigs,
                    portfolio,
                    tradedSymbols,
                    candleCache,
                    tradeValueCache,
                    marketDataWindow
            );
            exitEvaluationTotalNs += elapsedNanos(exitStartNs);
            if (!date.isBefore(nextRebalanceDate)) {
                List<StrategySelectionService.CandidateSelection> ranked;
                if (firstRebalancePending) {
                    ranked = initialRanked;
                } else {
                    long rankingStartNs = System.nanoTime();
                    ranked = strategyRebalancePlanner.rankCandidatesForRebalance(
                            draft,
                            date,
                            rebalanceCandidateLimit,
                            exitedIds,
                            preparedRankingData
                    );
                    rankingTotalNs += elapsedNanos(rankingStartNs);
                }

                long rebalanceStartNs = System.nanoTime();
                rebalance(
                        backtest,
                        date,
                        ranked,
                        portfolio,
                        tradedSymbols,
                        candleCache,
                        tradeValueCache,
                        sizingConfigs,
                        exitRuleConfigs,
                        firstRebalancePending,
                        marketDataWindow
                );
                rebalanceTotalNs += elapsedNanos(rebalanceStartNs);

                long eventSnapshotStartNs = System.nanoTime();
                saveEventSnapshot(backtest, date, firstRebalancePending ? "INITIAL_BUY" : "REBALANCE",
                        null, null, portfolio, tradedSymbols, candleCache, tradeValueCache, marketDataWindow);
                snapshotPersistTotalNs += elapsedNanos(eventSnapshotStartNs);
                nextRebalanceDate = strategyRebalancePlanner.nextRebalanceDate(date, backtest.getRebalanceCycle());
                firstRebalancePending = false;
            }

            long assetCalculationStartNs = System.nanoTime();
            long asset = Math.round(currentAsset(portfolio, date, candleCache, tradeValueCache, marketDataWindow));
            double totalRt = ((double) asset / backtest.getCapital() - 1.0) * 100.0;
            double dayRt = previousAsset > 0 ? ((double) asset / previousAsset - 1.0) * 100.0 : 0.0;
            dayReturns.add(dayRt);

            peakAsset = Math.max(peakAsset, asset);
            if (peakAsset > 0) {
                double drawdown = ((double) asset / peakAsset - 1.0) * 100.0;
                maxDrawdown = Math.min(maxDrawdown, drawdown);
            }

            // 5. Save Daily Return (Always save for smooth line chart)
            double periodRt = 0.0;
            if (snapshotDates.contains(date) && !date.equals(backtest.getStartDate())) {
                periodRt = previousSnapshotAsset != null && previousSnapshotAsset > 0
                        ? ((double) asset / previousSnapshotAsset - 1.0) * 100.0
                        : 0.0;
                previousSnapshotAsset = asset;
            }

            rows.add(new StrategyBacktestReturn(
                    backtest,
                    date,
                    asset,
                    totalRt,
                    periodRt,
                    resolveBenchmarkReturn(MarketDataCommonSymbols.KOSPI, kospiBasePrice, date, benchmarkPriceCache),
                    resolveBenchmarkReturn(MarketDataCommonSymbols.KOSDAQ, kosdaqBasePrice, date, benchmarkPriceCache)
            ));
            previousAsset = asset;
            assetCalculationTotalNs += elapsedNanos(assetCalculationStartNs);

            processedTradingDays += 1;
            int percent = (int) Math.floor((processedTradingDays * 100.0) / Math.max(totalTradingDays, 1));
            if (percent != lastPublishedPercent || processedTradingDays == totalTradingDays) {
                long progressPublishStartNs = System.nanoTime();
                strategyBacktestProgressSseService.publishProgress(
                        backtest,
                        "RUNNING",
                        "백테스트 계산 중",
                        date,
                        processedTradingDays,
                        totalTradingDays
                );
                progressPublishTotalNs += elapsedNanos(progressPublishStartNs);
                lastPublishedPercent = percent;

                int checkpoint = (percent / PROGRESS_LOG_INTERVAL_PERCENT) * PROGRESS_LOG_INTERVAL_PERCENT;
                if ((checkpoint >= lastLoggedCheckpoint + PROGRESS_LOG_INTERVAL_PERCENT) || processedTradingDays == totalTradingDays) {
                    log.info("[StrategyBacktest][PERF] phase=SIMULATION_PROGRESS backtestId={} progressPercent={} processedDays={}/{} loopElapsedMs={} exitEvalMs={} rankingMs={} rebalanceMs={} snapshotPersistMs={} assetCalcMs={} progressPublishMs={} holdings={} tradedSymbols={} candleCacheSymbols={} tradeValueCacheSymbols={}",
                            backtest.getPublicId(),
                            percent,
                            processedTradingDays,
                            totalTradingDays,
                            elapsedMs(loopStartNs),
                            nanosToMs(exitEvaluationTotalNs),
                            nanosToMs(rankingTotalNs),
                            nanosToMs(rebalanceTotalNs),
                            nanosToMs(snapshotPersistTotalNs),
                            nanosToMs(assetCalculationTotalNs),
                            nanosToMs(progressPublishTotalNs),
                            portfolio.holdings.size(),
                            tradedSymbols.size(),
                            candleCache.size(),
                            tradeValueCache.size());
                    lastLoggedCheckpoint = checkpoint;
                }
            }
        }
        long loopMs = elapsedMs(loopStartNs);
        throwIfInterrupted(backtest, lastTradingDate, interruptChecker);

        long finalSnapshotStartNs = System.nanoTime();
        saveEventSnapshot(
                backtest,
                lastTradingDate,
                "BACKTEST_FINISHED",
                null,
                null,
                portfolio,
                tradedSymbols,
                candleCache,
                tradeValueCache,
                marketDataWindow
        );
        snapshotPersistTotalNs += elapsedNanos(finalSnapshotStartNs);

        long persistResultStartNs = System.nanoTime();
        strategyBacktestReturnRepository.saveAll(rows);
        strategyBacktestStockRepository.saveAll(tradedSymbols.values().stream()
                .map(symbol -> new StrategyBacktestStock(backtest, symbol.getId(), symbol.getCode(), symbol.getName()))
                .toList());
        long persistResultMs = elapsedMs(persistResultStartNs);
        log.info("[StrategyBacktest][PERF] phase=PERSIST_RESULTS backtestId={} rows={} tradedSymbols={} elapsedMs={}",
                backtest.getPublicId(),
                rows.size(),
                tradedSymbols.size(),
                persistResultMs);

        long finalAsset = previousAsset;
        long profit = finalAsset - backtest.getCapital();
        double totalReturn = ((double) finalAsset / backtest.getCapital() - 1.0) * 100.0;
        long totalDays = Math.max(1, ChronoUnit.DAYS.between(backtest.getStartDate(), backtest.getEndDate()));
        double years = totalDays / 365.0;
        double cagr = years > 0
                ? (Math.pow((double) finalAsset / backtest.getCapital(), 1.0 / years) - 1.0) * 100.0
                : totalReturn;
        double dailyAverage = dayReturns.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        double winRate = portfolio.closedTradeCount > 0
                ? ((double) portfolio.winningTradeCount / portfolio.closedTradeCount) * 100.0
                : 0.0;

        backtest.markCompleted(
                dailyAverage,
                totalReturn,
                cagr,
                Math.abs(maxDrawdown),
                winRate,
                profit,
                finalAsset,
                OffsetDateTime.now()
        );
        persistCompletedNotification(backtest, draft);
        publishCompletedProgressAfterCommit(backtest, lastTradingDate, totalTradingDays);
        long totalElapsedMs = elapsedMs(simulationStartNs);

        log.info("[StrategyBacktest][PERF] phase=SIMULATION_FINISHED backtestId={} strategyId={} totalElapsedMs={} loadTradingDatesMs={} cleanupMs={} prepareMs={} loopMs={} persistResultsMs={} exitEvalMs={} rankingMs={} rebalanceMs={} snapshotPersistMs={} assetCalcMs={} progressPublishMs={} processedDays={}/{}",
                backtest.getPublicId(),
                draft.getId(),
                totalElapsedMs,
                loadTradingDatesMs,
                cleanupMs,
                prepareMs,
                loopMs,
                persistResultMs,
                nanosToMs(exitEvaluationTotalNs),
                nanosToMs(rankingTotalNs),
                nanosToMs(rebalanceTotalNs),
                nanosToMs(snapshotPersistTotalNs),
                nanosToMs(assetCalculationTotalNs),
                nanosToMs(progressPublishTotalNs),
                processedTradingDays,
                totalTradingDays);

        log.info("[StrategyBacktest] one-year simulation done backtestId={} strategyId={} finalAsset={} profit={} totalReturn={} winRate={} closedTrades={} winningTrades={} traded={}",
                backtest.getPublicId(),
                draft.getId(),
                finalAsset,
                profit,
                round(totalReturn),
                round(winRate),
                portfolio.closedTradeCount,
                portfolio.winningTradeCount,
                tradedSymbols.values().stream().map(Symbol::getCode).collect(Collectors.joining(", ")));
    }

    private void rebalance(
            StrategyBacktest backtest,
            LocalDate date,
            List<StrategySelectionService.CandidateSelection> ranked,
            PortfolioState portfolio,
            Map<Long, Symbol> tradedSymbols,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            StrategySizingConfigResolver.SizingConfigs sizingConfigs,
            StrategyExitRuleEvaluator.ExitRuleConfigs exitRuleConfigs,
            boolean isInitialRebalance,
            MarketDataWindow marketDataWindow
    ) {
        List<StrategySelectionService.CandidateSelection> selected = strategySizingService.selectBySectorLimit(
                ranked,
                backtest.getMaxHoldings(),
                sizingConfigs != null ? sizingConfigs.sectorMaxHoldings() : null
        );
        Set<Long> targetIds = selected.stream().map(item -> item.symbol().getId()).collect(Collectors.toCollection(LinkedHashSet::new));
        log.debug("[StrategyBacktest] rebalance backtestId={} date={} targetCount={} holdingsBefore={} cashBefore={}",
                backtest.getPublicId(), date, targetIds.size(), portfolio.holdings.size(), Math.round(portfolio.cash));
        if (isInitialRebalance) {
            log.debug("[StrategyBacktest][INIT] after sector/max-holdings selection backtestId={} date={} ranked={} selected={} maxHoldings={}",
                    backtest.getPublicId(),
                    date,
                    ranked.size(),
                    selected.size(),
                    backtest.getMaxHoldings());
        }

        for (Long heldId : new ArrayList<>(portfolio.holdings.keySet())) {
            if (!targetIds.contains(heldId)) {
                liquidate(backtest, portfolio, heldId, date, candleCache, tradeValueCache, marketDataWindow);
            }
        }

        if (selected.isEmpty()) {
            return;
        }

        double asset = currentAsset(portfolio, date, candleCache, tradeValueCache, marketDataWindow);
        double baseTargetValue = asset / selected.size();
        Map<Long, Double> targetValues = resolveTargetValues(
                date,
                selected,
                asset,
                baseTargetValue,
                sizingConfigs,
                exitRuleConfigs,
                candleCache,
                tradeValueCache,
                marketDataWindow
        );

        for (StrategySelectionService.CandidateSelection candidate : selected) {
            Symbol symbol = candidate.symbol();
            Double targetValue = targetValues.get(symbol.getId());
            if (targetValue == null) {
                continue;
            }
            double close = resolveClose(symbol.getId(), date, candleCache, tradeValueCache, marketDataWindow);
            if (close <= 0) {
                continue;
            }

            PositionState currentPosition = portfolio.holdings.get(symbol.getId());
            long currentShares = currentPosition != null ? currentPosition.quantity : 0L;
            if (currentShares <= 0) {
                continue;
            }
            double currentValue = currentShares * close;
            if (currentValue <= targetValue) {
                continue;
            }
            long reduceShares = (long) Math.floor((currentValue - targetValue) / close);
            if (reduceShares > 0) {
                executeSell(backtest, portfolio, symbol.getId(), reduceShares, date, candleCache, tradeValueCache, marketDataWindow);
            }
        }

        int newEntriesThisRebalance = 0;
        int maxNewEntriesPerRebalance = sizingConfigs != null && sizingConfigs.maxNewEntriesPerRebalance() != null
                ? sizingConfigs.maxNewEntriesPerRebalance()
                : Integer.MAX_VALUE;
        int skippedNoTargetValue = 0;
        int skippedNoClose = 0;
        int skippedNoDeficit = 0;
        int skippedByEntryCap = 0;
        int skippedQtyZeroByDeficit = 0;
        int skippedQtyZeroByCash = 0;
        int executedBuys = 0;

        for (StrategySelectionService.CandidateSelection candidate : selected) {
            Symbol symbol = candidate.symbol();
            Double targetValue = targetValues.get(symbol.getId());
            if (targetValue == null || targetValue <= 0) {
                skippedNoTargetValue++;
                tradedSymbols.put(symbol.getId(), symbol);
                continue;
            }

            double close = resolveClose(symbol.getId(), date, candleCache, tradeValueCache, marketDataWindow);
            if (close <= 0) {
                skippedNoClose++;
                tradedSymbols.put(symbol.getId(), symbol);
                continue;
            }

            PositionState currentPosition = portfolio.holdings.get(symbol.getId());
            long currentShares = currentPosition != null ? currentPosition.quantity : 0L;
            double currentValue = currentShares * close;
            double deficit = targetValue - currentValue;
            if (deficit <= 0) {
                skippedNoDeficit++;
                tradedSymbols.put(symbol.getId(), symbol);
                continue;
            }
            if (!strategySizingService.canOpenNewPosition(currentShares, newEntriesThisRebalance, maxNewEntriesPerRebalance)) {
                skippedByEntryCap++;
                tradedSymbols.put(symbol.getId(), symbol);
                continue;
            }

            double buyPrice = close * (1.0 + backtest.getSlippageRate());
            long quantity = (long) Math.floor(deficit / (buyPrice * (1.0 + backtest.getFeeRate())));
            if (quantity <= 0) {
                skippedQtyZeroByDeficit++;
                tradedSymbols.put(symbol.getId(), symbol);
                continue;
            }

            double gross = quantity * buyPrice;
            double fee = gross * backtest.getFeeRate();
            double totalCost = gross + fee;
            if (totalCost > portfolio.cash) {
                quantity = (long) Math.floor(portfolio.cash / (buyPrice * (1.0 + backtest.getFeeRate())));
                if (quantity <= 0) {
                    skippedQtyZeroByCash++;
                    tradedSymbols.put(symbol.getId(), symbol);
                    continue;
                }
                gross = quantity * buyPrice;
                fee = gross * backtest.getFeeRate();
                totalCost = gross + fee;
            }

            portfolio.cash -= totalCost;
            upsertPosition(portfolio, symbol.getId(), quantity, buyPrice, date);
            if (currentShares <= 0) {
                newEntriesThisRebalance++;
            }
            executedBuys++;
            tradedSymbols.put(symbol.getId(), symbol);
        }

        if (isInitialRebalance) {
            log.debug("[StrategyBacktest][INIT] buy execution summary backtestId={} date={} selected={} executedBuys={} newEntries={} entryCap={} skipNoTarget={} skipNoClose={} skipNoDeficit={} skipByEntryCap={} skipQtyDeficit={} skipQtyCash={} cashAfter={}",
                    backtest.getPublicId(),
                    date,
                    selected.size(),
                    executedBuys,
                    newEntriesThisRebalance,
                    maxNewEntriesPerRebalance,
                    skippedNoTargetValue,
                    skippedNoClose,
                    skippedNoDeficit,
                    skippedByEntryCap,
                    skippedQtyZeroByDeficit,
                    skippedQtyZeroByCash,
                    Math.round(portfolio.cash));
        }

        log.debug("[StrategyBacktest] rebalance applied backtestId={} date={} holdingsAfter={} cashAfter={} selected={}",
                backtest.getPublicId(),
                date,
                portfolio.holdings.size(),
                Math.round(portfolio.cash),
                selected.stream().map(item -> item.symbol().getCode()).collect(Collectors.joining(", ")));
    }

    private Set<Long> applyExitRules(
            StrategyBacktest backtest,
            LocalDate date,
            StrategyExitRuleEvaluator.ExitRuleConfigs exitRuleConfigs,
            PortfolioState portfolio,
            Map<Long, Symbol> tradedSymbols,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        if (exitRuleConfigs == null || portfolio.holdings.isEmpty()) {
            return Set.of();
        }

        Set<Long> triggeredIds = new LinkedHashSet<>();
        for (Long symbolId : new ArrayList<>(portfolio.holdings.keySet())) {
            PositionState position = portfolio.holdings.get(symbolId);
            if (position == null || position.quantity <= 0) {
                continue;
            }

            StrategyExitRuleEvaluator.ExitTrigger trigger = strategyExitService.evaluate(
                    symbolId,
                    toEvaluatorPosition(position),
                    date,
                    exitRuleConfigs,
                    resolveSymbolCandles(symbolId, candleCache, tradeValueCache, marketDataWindow)
            );
            if (trigger == null) {
                continue;
            }

            Symbol triggerSymbol = tradedSymbols.get(symbolId);
            liquidate(backtest, portfolio, symbolId, date, candleCache, tradeValueCache, marketDataWindow);
            triggeredIds.add(symbolId);
            saveEventSnapshot(
                    backtest,
                    date,
                    trigger.eventType(),
                    triggerSymbol != null ? triggerSymbol.getCode() : null,
                    triggerSymbol != null ? triggerSymbol.getName() : null,
                    portfolio,
                    tradedSymbols,
                    candleCache,
                    tradeValueCache,
                    marketDataWindow
            );
            log.debug("[StrategyBacktest] exit triggered backtestId={} date={} symbolId={} code={} eventType={} detail={}",
                    backtest.getPublicId(),
                    date,
                    symbolId,
                    triggerSymbol != null ? triggerSymbol.getCode() : "unknown",
                    trigger.eventType(),
                    trigger.detail());
        }
        return triggeredIds;
    }

    private StrategyExitRuleEvaluator.PositionState toEvaluatorPosition(PositionState position) {
        return new StrategyExitRuleEvaluator.PositionState(
                position.avgBuyPrice,
                position.entryDate,
                position.entryReferencePrice
        );
    }

    private void liquidate(
            StrategyBacktest backtest,
            PortfolioState portfolio,
            Long symbolId,
            LocalDate date,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        PositionState position = portfolio.holdings.get(symbolId);
        if (position == null || position.quantity <= 0) {
            return;
        }
        executeSell(backtest, portfolio, symbolId, position.quantity, date, candleCache, tradeValueCache, marketDataWindow);
    }

    private void executeSell(
            StrategyBacktest backtest,
            PortfolioState portfolio,
            Long symbolId,
            long quantity,
            LocalDate date,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        PositionState position = portfolio.holdings.remove(symbolId);
        if (position == null || position.quantity <= 0 || quantity <= 0) {
            return;
        }
        long safeQuantity = Math.min(quantity, position.quantity);
        double close = resolveClose(symbolId, date, candleCache, tradeValueCache, marketDataWindow);
        if (close <= 0) {
            portfolio.holdings.put(symbolId, position);
            return;
        }
        double sellPrice = close * (1.0 - backtest.getSlippageRate());
        double gross = safeQuantity * sellPrice;
        double fee = gross * backtest.getFeeRate();
        portfolio.cash += gross - fee;
        portfolio.closedTradeCount++;
        if (sellPrice > position.avgBuyPrice) {
            portfolio.winningTradeCount++;
        }

        long remaining = position.quantity - safeQuantity;
        if (remaining > 0) {
            position.quantity = remaining;
            portfolio.holdings.put(symbolId, position);
        }
    }

    private double currentAsset(
            PortfolioState portfolio,
            LocalDate date,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        double asset = portfolio.cash;
        for (Map.Entry<Long, PositionState> entry : portfolio.holdings.entrySet()) {
            asset += entry.getValue().quantity * resolveClose(
                    entry.getKey(),
                    date,
                    candleCache,
                    tradeValueCache,
                    marketDataWindow
            );
        }
        return asset;
    }

    private double resolveClose(
            Long symbolId,
            LocalDate date,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles =
                resolveSymbolCandles(symbolId, candleCache, tradeValueCache, marketDataWindow);
        Map.Entry<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> entry = candles.floorEntry(date);
        return entry != null && entry.getValue() != null && entry.getValue().close() != null
                ? entry.getValue().close()
                : 0.0;
    }

    private Map<Long, Double> resolveTargetValues(
            LocalDate date,
            List<StrategySelectionService.CandidateSelection> selected,
            double asset,
            double baseTargetValue,
            StrategySizingConfigResolver.SizingConfigs sizingConfigs,
            StrategyExitRuleEvaluator.ExitRuleConfigs exitRuleConfigs,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        Map<Long, Double> targetValues = new LinkedHashMap<>();
        for (StrategySelectionService.CandidateSelection candidate : selected) {
            Symbol symbol = candidate.symbol();
            double targetValue = baseTargetValue;

            targetValue = strategySizingService.capByMaxWeight(
                    targetValue,
                    asset,
                    sizingConfigs != null ? sizingConfigs.maxWeight() : null
            );

            if (sizingConfigs != null
                    && sizingConfigs.liquidityLookbackDays() != null
                    && sizingConfigs.liquidityMaxRatio() != null) {
                Double avgTradeValue = resolveAverageTradeValue(
                        symbol.getId(),
                        date,
                        sizingConfigs.liquidityLookbackDays(),
                        tradeValueCache,
                        candleCache,
                        marketDataWindow
                );
                targetValue = strategySizingService.capByLiquidity(
                        targetValue,
                        avgTradeValue,
                        sizingConfigs.liquidityMaxRatio()
                );
            }

            if (sizingConfigs != null && sizingConfigs.riskPerTradeRatio() != null) {
                Double riskCap = resolveRiskCappedValue(
                        symbol.getId(),
                        date,
                        asset,
                        sizingConfigs.riskPerTradeRatio(),
                        exitRuleConfigs,
                        candleCache,
                        tradeValueCache,
                        marketDataWindow
                );
                if (riskCap != null && riskCap >= 0) {
                    targetValue = Math.min(targetValue, riskCap);
                }
            }

            targetValues.put(symbol.getId(), Math.max(targetValue, 0.0));
        }
        return targetValues;
    }

    private Double resolveAverageTradeValue(
            Long symbolId,
            LocalDate date,
            int period,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            MarketDataWindow marketDataWindow
    ) {
        if (period <= 0) {
            return null;
        }
        NavigableMap<LocalDate, Double> tradeValues = resolveTradeValues(symbolId, tradeValueCache, candleCache, marketDataWindow);
        if (tradeValues.isEmpty()) {
            return null;
        }
        NavigableMap<LocalDate, Double> history = tradeValues.headMap(date, true);
        double sum = 0.0d;
        int considered = 0;
        int validCount = 0;
        for (Map.Entry<LocalDate, Double> entry : history.descendingMap().entrySet()) {
            if (considered >= period) {
                break;
            }
            considered++;
            Double value = entry.getValue();
            if (value != null) {
                sum += value;
                validCount++;
            }
        }
        if (considered < period || validCount == 0) {
            return null;
        }
        double average = sum / validCount;
        return Double.isFinite(average) && average > 0 ? average : null;
    }

    private Double resolveRiskCappedValue(
            Long symbolId,
            LocalDate date,
            double asset,
            double riskPerTradeRatio,
            StrategyExitRuleEvaluator.ExitRuleConfigs exitRuleConfigs,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        if (riskPerTradeRatio <= 0) {
            return null;
        }
        if (exitRuleConfigs == null || exitRuleConfigs.atrStop() == null) {
            return null;
        }
        double close = resolveClose(symbolId, date, candleCache, tradeValueCache, marketDataWindow);
        if (close <= 0) {
            return null;
        }
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles =
                resolveSymbolCandles(symbolId, candleCache, tradeValueCache, marketDataWindow);
        double atr = strategyExitService.resolveAtr(date, exitRuleConfigs.atrStop().period(), candles);
        return strategySizingService.resolveRiskCapValue(
                asset,
                close,
                atr,
                exitRuleConfigs.atrStop().multiplier(),
                riskPerTradeRatio
        );
    }

    private NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> resolveSymbolCandles(
            Long symbolId,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        ensureSymbolMarketDataLoaded(symbolId, candleCache, tradeValueCache, marketDataWindow);
        return candleCache.getOrDefault(symbolId, new TreeMap<>());
    }

    private NavigableMap<LocalDate, Double> resolveTradeValues(
            Long symbolId,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            MarketDataWindow marketDataWindow
    ) {
        ensureSymbolMarketDataLoaded(symbolId, candleCache, tradeValueCache, marketDataWindow);
        return tradeValueCache.getOrDefault(symbolId, new TreeMap<>());
    }

    private void ensureSymbolMarketDataLoaded(
            Long symbolId,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        if (candleCache.containsKey(symbolId) && tradeValueCache.containsKey(symbolId)) {
            return;
        }

        List<Candle> candleSeries = marketDataWindow.symbolSeriesCache.computeIfAbsent(
                symbolId,
                id -> loadSymbolCandleSeries(id, marketDataWindow)
        );

        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = candleSeries.stream()
                .collect(Collectors.toMap(
                        candle -> candle.getTs().atZone(ZoneOffset.UTC).toLocalDate(),
                        candle -> new StrategyExitRuleEvaluator.CandleSnapshot(
                                candle.getOpen(),
                                candle.getHigh(),
                                candle.getLow(),
                                candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose()
                        ),
                        (left, right) -> right,
                        TreeMap::new
                ));

        NavigableMap<LocalDate, Double> tradeValues = candleSeries.stream()
                .collect(Collectors.toMap(
                        candle -> candle.getTs().atZone(ZoneOffset.UTC).toLocalDate(),
                        candle -> candle.getTradeValue() != null ? candle.getTradeValue() : 0.0,
                        (left, right) -> right,
                        TreeMap::new
                ));

        candleCache.put(symbolId, candles);
        tradeValueCache.put(symbolId, tradeValues);
    }

    private List<Candle> loadSymbolCandleSeries(Long symbolId, MarketDataWindow marketDataWindow) {
        long startNs = System.nanoTime();
        Instant from = marketDataWindow.startDate.atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant to = marketDataWindow.endDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        List<Candle> candles = candleRepository.findBySymbolIdAndTimeframeAndTsBetweenOrderByTsAsc(
                symbolId,
                CandleTimeframe.D,
                from,
                to
        );

        long elapsedMs = elapsedMs(startNs);
        if (elapsedMs >= SLOW_QUERY_LOG_THRESHOLD_MS) {
            log.info("[StrategyBacktest][PERF] phase=LOAD_SYMBOL_MARKET_DATA symbolId={} rows={} elapsedMs={} fromDate={} toDate={}",
                    symbolId,
                    candles.size(),
                    elapsedMs,
                    marketDataWindow.startDate,
                    marketDataWindow.endDate);
        } else {
            log.debug("[StrategyBacktest][PERF] phase=LOAD_SYMBOL_MARKET_DATA symbolId={} rows={} elapsedMs={} fromDate={} toDate={}",
                    symbolId,
                    candles.size(),
                    elapsedMs,
                    marketDataWindow.startDate,
                    marketDataWindow.endDate);
        }
        return candles;
    }

    private NavigableMap<LocalDate, Double> loadIndexPrices(String indexName) {
        long startNs = System.nanoTime();
        Instant from = Instant.parse("2000-01-01T00:00:00Z");
        Instant to = Instant.parse("2100-01-01T00:00:00Z");
        NavigableMap<LocalDate, Double> prices =
                indexCandleRepository.findByIndexNameAndTsBetweenOrderByTsAsc(indexName, from, to).stream()
                .collect(Collectors.toMap(
                        candle -> candle.getTs().atZone(ZoneOffset.UTC).toLocalDate(),
                        candle -> candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose(),
                        (left, right) -> right,
                        TreeMap::new
                ));
        long elapsedMs = elapsedMs(startNs);
        if (elapsedMs >= SLOW_QUERY_LOG_THRESHOLD_MS) {
            log.info("[StrategyBacktest][PERF] phase=LOAD_INDEX_PRICES indexName={} rows={} elapsedMs={}",
                    indexName,
                    prices.size(),
                    elapsedMs);
        } else {
            log.debug("[StrategyBacktest][PERF] phase=LOAD_INDEX_PRICES indexName={} rows={} elapsedMs={}",
                    indexName,
                    prices.size(),
                    elapsedMs);
        }
        return prices;
    }

    private List<LocalDate> loadTradingDates(LocalDate startDate, LocalDate endDate) {
        long startNs = System.nanoTime();
        Instant from = startDate.atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant to = endDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        List<LocalDate> tradingDates = candleRepository.findDistinctTsByTimeframeAndTsBetweenOrderByTsAsc(CandleTimeframe.D, from, to).stream()
                .map(ts -> ts.atZone(ZoneOffset.UTC).toLocalDate())
                .toList();
        log.info("[StrategyBacktest][PERF] phase=QUERY_TRADING_DATES startDate={} endDate={} tradingDays={} elapsedMs={}",
                startDate,
                endDate,
                tradingDates.size(),
                elapsedMs(startNs));
        return tradingDates;
    }

    private LocalDate resolveSymbolMarketDataStartDate(
            LocalDate backtestStartDate,
            StrategySizingConfigResolver.SizingConfigs sizingConfigs,
            StrategyExitRuleEvaluator.ExitRuleConfigs exitRuleConfigs
    ) {
        int lookbackDays = DEFAULT_SYMBOL_MARKET_DATA_LOOKBACK_DAYS;
        if (sizingConfigs != null && sizingConfigs.liquidityLookbackDays() != null) {
            lookbackDays = Math.max(lookbackDays, sizingConfigs.liquidityLookbackDays() + 5);
        }
        if (exitRuleConfigs != null && exitRuleConfigs.atrStop() != null) {
            lookbackDays = Math.max(lookbackDays, exitRuleConfigs.atrStop().period() + 5);
        }
        if (exitRuleConfigs != null && exitRuleConfigs.trendBreak() != null) {
            int trendBreakLookback = exitRuleConfigs.trendBreak().maPeriod()
                    + exitRuleConfigs.trendBreak().consecutiveDays()
                    + 5;
            lookbackDays = Math.max(lookbackDays, trendBreakLookback);
        }
        return backtestStartDate.minusDays(lookbackDays);
    }

    private Set<LocalDate> resolveMonthlySnapshotDates(List<LocalDate> tradingDates, LocalDate startAnchorDate) {
        LinkedHashSet<LocalDate> snapshotDates = new LinkedHashSet<>();
        if (tradingDates.isEmpty()) {
            return snapshotDates;
        }

        LocalDate lastTradingDate = tradingDates.get(tradingDates.size() - 1);
        LocalDate anchorDate = startAnchorDate != null ? startAnchorDate : tradingDates.get(0);
        LocalDate cursor = anchorDate.plusMonths(1);

        while (!cursor.isAfter(lastTradingDate)) {
            LocalDate snapshotDate = findFirstTradingDateOnOrAfter(tradingDates, cursor);
            if (snapshotDate == null) {
                break;
            }
            snapshotDates.add(snapshotDate);
            cursor = cursor.plusMonths(1);
        }

        snapshotDates.add(lastTradingDate);
        if (snapshotDates.isEmpty()) {
            snapshotDates.add(lastTradingDate);
        }
        return snapshotDates;
    }

    private LocalDate findFirstTradingDateOnOrAfter(List<LocalDate> tradingDates, LocalDate targetDate) {
        int index = Collections.binarySearch(tradingDates, targetDate);
        if (index >= 0) {
            return tradingDates.get(index);
        }
        int insertionPoint = -index - 1;
        if (insertionPoint < 0 || insertionPoint >= tradingDates.size()) {
            return null;
        }
        return tradingDates.get(insertionPoint);
    }

    private Double resolveBenchmarkBasePrice(
            String indexName,
            LocalDate baseDate,
            Map<String, NavigableMap<LocalDate, Double>> benchmarkPriceCache
    ) {
        double price = resolveIndexClose(indexName, baseDate, benchmarkPriceCache);
        return price > 0 ? price : null;
    }

    private Double resolveBenchmarkReturn(
            String indexName,
            Double basePrice,
            LocalDate date,
            Map<String, NavigableMap<LocalDate, Double>> benchmarkPriceCache
    ) {
        if (basePrice == null || basePrice <= 0) {
            return null;
        }
        double currentPrice = resolveIndexClose(indexName, date, benchmarkPriceCache);
        if (currentPrice <= 0) {
            return null;
        }
        return ((currentPrice / basePrice) - 1.0) * 100.0;
    }

    private double resolveIndexClose(
            String indexName,
            LocalDate date,
            Map<String, NavigableMap<LocalDate, Double>> benchmarkPriceCache
    ) {
        NavigableMap<LocalDate, Double> prices = benchmarkPriceCache.computeIfAbsent(indexName, this::loadIndexPrices);
        Map.Entry<LocalDate, Double> entry = prices.floorEntry(date);
        return entry != null && entry.getValue() != null ? entry.getValue() : 0.0;
    }

    private void upsertPosition(PortfolioState portfolio, Long symbolId, long buyQuantity, double buyPrice, LocalDate buyDate) {
        PositionState existing = portfolio.holdings.get(symbolId);
        if (existing == null) {
            portfolio.holdings.put(symbolId, new PositionState(buyQuantity, buyPrice, buyDate, buyPrice));
            return;
        }

        long totalQuantity = existing.quantity + buyQuantity;
        if (totalQuantity <= 0) {
            portfolio.holdings.remove(symbolId);
            return;
        }

        double totalCost = (existing.avgBuyPrice * existing.quantity) + (buyPrice * buyQuantity);
        existing.quantity = totalQuantity;
        existing.avgBuyPrice = totalCost / totalQuantity;
    }

    private void saveEventSnapshot(
            StrategyBacktest backtest,
            LocalDate eventDate,
            String eventType,
            String triggerCode,
            String triggerName,
            PortfolioState portfolio,
            Map<Long, Symbol> tradedSymbols,
            Map<Long, NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot>> candleCache,
            Map<Long, NavigableMap<LocalDate, Double>> tradeValueCache,
            MarketDataWindow marketDataWindow
    ) {
        long totalAsset = Math.round(currentAsset(portfolio, eventDate, candleCache, tradeValueCache, marketDataWindow));
        StrategyBacktestEvent event = strategyBacktestEventRepository.save(new StrategyBacktestEvent(
                backtest,
                eventDate,
                eventType,
                triggerCode,
                triggerName,
                Math.round(portfolio.cash),
                totalAsset
        ));

        if (portfolio.holdings.isEmpty()) {
            return;
        }

        List<StrategyBacktestEventPosition> positions = new ArrayList<>();
        for (Map.Entry<Long, PositionState> entry : portfolio.holdings.entrySet()) {
            Long symbolId = entry.getKey();
            PositionState state = entry.getValue();
            Symbol symbol = tradedSymbols.get(symbolId);
            if (symbol == null) {
                continue;
            }

            double closePrice = resolveClose(symbolId, eventDate, candleCache, tradeValueCache, marketDataWindow);
            long marketValue = Math.round(closePrice * state.quantity);
            double weight = totalAsset > 0 ? ((double) marketValue / totalAsset) * 100.0 : 0.0;
            positions.add(new StrategyBacktestEventPosition(
                    event,
                    symbolId,
                    symbol.getCode(),
                    symbol.getName(),
                    state.quantity,
                    state.avgBuyPrice,
                    closePrice,
                    marketValue,
                    weight
            ));
        }

        if (!positions.isEmpty()) {
            strategyBacktestEventPositionRepository.saveAll(positions);
        }
    }

    private long elapsedMs(long startNanoTime) {
        return nanosToMs(System.nanoTime() - startNanoTime);
    }

    private long elapsedNanos(long startNanoTime) {
        return System.nanoTime() - startNanoTime;
    }

    private long nanosToMs(long nanos) {
        return nanos / 1_000_000L;
    }

    private void throwIfInterrupted(
            StrategyBacktest backtest,
            LocalDate currentDate,
            BacktestInterruptChecker interruptChecker
    ) {
        boolean interrupted = Thread.currentThread().isInterrupted();
        if (!interrupted && interruptChecker != null) {
            try {
                interrupted = interruptChecker.shouldInterrupt();
            } catch (Exception exception) {
                log.debug("[StrategyBacktest] interrupt checker failed backtestId={} reason={}",
                        backtest.getPublicId(),
                        exception.getMessage());
            }
        }

        if (!interrupted) {
            return;
        }

        String message = currentDate != null
                ? "사용자 요청으로 백테스트가 취소되었습니다. (기준일: %s)".formatted(currentDate)
                : "사용자 요청으로 백테스트가 취소되었습니다.";
        throw new BacktestInterruptedException(message);
    }

    private String round(double value) {
        return String.format(Locale.US, "%.4f", value);
    }

    private void persistCompletedNotification(StrategyBacktest backtest, StrategyDraft draft) {
        if (backtest == null || backtest.getPublicId() == null) {
            return;
        }

        try {
            Long userId = null;
            if (backtest.getUser() != null) {
                userId = backtest.getUser().getId();
            }
            String strategyName = draft != null ? draft.getName() : null;
            userNotificationService.createBacktestTerminalNotification(
                    userId,
                    backtest.getPublicId(),
                    strategyName,
                    "COMPLETED",
                    "백테스트가 완료되었습니다!"
            );
        } catch (Exception exception) {
            log.warn("[UserNotification] failed to persist completion notification in simulation backtestId={} reason={}",
                    backtest.getPublicId(),
                    exception.getMessage());
        }
    }

    private void publishCompletedProgressAfterCommit(
            StrategyBacktest backtest,
            LocalDate lastTradingDate,
            int totalTradingDays
    ) {
        Runnable publishTask = () -> strategyBacktestProgressSseService.publishProgress(
                backtest,
                "COMPLETED",
                "백테스트완료!",
                lastTradingDate,
                totalTradingDays,
                totalTradingDays
        );

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    publishTask.run();
                }
            });
            return;
        }

        publishTask.run();
    }

    private static class MarketDataWindow {
        private final LocalDate startDate;
        private final LocalDate endDate;
        private final Map<Long, List<Candle>> symbolSeriesCache = new LinkedHashMap<>();

        private MarketDataWindow(LocalDate startDate, LocalDate endDate) {
            this.startDate = startDate;
            this.endDate = endDate;
        }
    }

    private static class PortfolioState {
        private double cash;
        private final Map<Long, PositionState> holdings = new LinkedHashMap<>();
        private long closedTradeCount;
        private long winningTradeCount;

        private PortfolioState(long cash) {
            this.cash = cash;
        }
    }

    private static class PositionState {
        private long quantity;
        private double avgBuyPrice;
        private LocalDate entryDate;
        private double entryReferencePrice;

        private PositionState(long quantity, double avgBuyPrice, LocalDate entryDate, double entryReferencePrice) {
            this.quantity = quantity;
            this.avgBuyPrice = avgBuyPrice;
            this.entryDate = entryDate;
            this.entryReferencePrice = entryReferencePrice;
        }
    }

    @FunctionalInterface
    public interface BacktestInterruptChecker {
        boolean shouldInterrupt();
    }
}
