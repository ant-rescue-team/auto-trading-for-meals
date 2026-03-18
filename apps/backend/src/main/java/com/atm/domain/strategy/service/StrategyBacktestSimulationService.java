package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.entity.IndexCandle;
import com.atm.domain.marketdata.MarketDataCommonSymbols;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.marketdata.repository.IndexCandleRepository;
import com.atm.domain.strategy.dto.StrategyRebalanceCycle;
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
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class StrategyBacktestSimulationService {

    private final CandleRepository candleRepository;
    private final IndexCandleRepository indexCandleRepository;
    private final StrategySelectionService strategySelectionService;
    private final StrategyBacktestEventRepository strategyBacktestEventRepository;
    private final StrategyBacktestEventPositionRepository strategyBacktestEventPositionRepository;
    private final StrategyBacktestStockRepository strategyBacktestStockRepository;
    private final StrategyBacktestReturnRepository strategyBacktestReturnRepository;

    public void simulateOneYear(StrategyBacktest backtest) {
        StrategyDraft draft = backtest.getStrategyDraft();
        List<LocalDate> tradingDates = loadTradingDates(backtest.getStartDate(), backtest.getEndDate());
        if (tradingDates.isEmpty()) {
            backtest.markFailed(OffsetDateTime.now());
            log.warn("[StrategyBacktest] no trading dates strategyId={} backtestId={} startDate={} endDate={}",
                    draft.getId(), backtest.getPublicId(), backtest.getStartDate(), backtest.getEndDate());
            return;
        }

        strategyBacktestStockRepository.deleteByBacktest(backtest);
        strategyBacktestReturnRepository.deleteByBacktest(backtest);
        strategyBacktestEventRepository.deleteByBacktest(backtest);

        PortfolioState portfolio = new PortfolioState(backtest.getCapital());
        Map<Long, Symbol> tradedSymbols = new LinkedHashMap<>();
        Map<Long, NavigableMap<LocalDate, Double>> priceCache = new HashMap<>();
        Map<String, NavigableMap<LocalDate, Double>> benchmarkPriceCache = new HashMap<>();
        List<StrategyBacktestReturn> rows = new ArrayList<>();
        Set<LocalDate> snapshotDates = resolveMonthlySnapshotDates(tradingDates, backtest.getStartDate());

        List<StrategySelectionService.CandidateSelection> initialRanked =
                strategySelectionService.rankPrimaryCandidates(draft, tradingDates.get(0), backtest.getMaxHoldings());
        if (initialRanked.isEmpty()) {
            backtest.markFailed(OffsetDateTime.now());
            log.warn("[StrategyBacktest] no ranked candidates strategyId={} backtestId={} startDate={} primaryPriority={}",
                    draft.getId(),
                    backtest.getPublicId(),
                    tradingDates.get(0),
                    draft.getPrimaryBuyPriorityCode());
            return;
        }

        LocalDate nextRebalanceDate = tradingDates.get(0);
        long previousAsset = backtest.getCapital();
        long peakAsset = previousAsset;
        double maxDrawdown = 0.0;
        List<Double> dayReturns = new ArrayList<>();
        boolean firstRebalancePending = true;
        Double kospiBasePrice = resolveBenchmarkBasePrice(MarketDataCommonSymbols.KOSPI, tradingDates.get(0), benchmarkPriceCache);
        Double kosdaqBasePrice = resolveBenchmarkBasePrice(MarketDataCommonSymbols.KOSDAQ, tradingDates.get(0), benchmarkPriceCache);
        Long previousSnapshotAsset = null;
        if (kospiBasePrice == null || kosdaqBasePrice == null) {
            log.warn("[StrategyBacktest] benchmark base price missing backtestId={} kospiBase={} kosdaqBase={}",
                    backtest.getPublicId(), kospiBasePrice, kosdaqBasePrice);
        }

        for (LocalDate date : tradingDates) {
            if (!date.isBefore(nextRebalanceDate)) {
                List<StrategySelectionService.CandidateSelection> ranked = firstRebalancePending
                        ? initialRanked
                        : strategySelectionService.rankPrimaryCandidates(draft, date, backtest.getMaxHoldings());
                rebalance(backtest, date, ranked, portfolio, tradedSymbols, priceCache);
                saveEventSnapshot(
                        backtest,
                        date,
                        firstRebalancePending ? "INITIAL_BUY" : "REBALANCE",
                        portfolio,
                        tradedSymbols,
                        priceCache
                );
                nextRebalanceDate = nextRebalanceDate(date, parseCycle(backtest.getRebalanceCycle()));
                firstRebalancePending = false;
            }

            long asset = Math.round(currentAsset(portfolio, date, priceCache));
            double totalRt = ((double) asset / backtest.getCapital() - 1.0) * 100.0;
            double dayRt = previousAsset > 0 ? ((double) asset / previousAsset - 1.0) * 100.0 : 0.0;
            dayReturns.add(dayRt);

            peakAsset = Math.max(peakAsset, asset);
            if (peakAsset > 0) {
                double drawdown = ((double) asset / peakAsset - 1.0) * 100.0;
                maxDrawdown = Math.min(maxDrawdown, drawdown);
            }

            if (snapshotDates.contains(date)) {
                double periodRt = previousSnapshotAsset != null && previousSnapshotAsset > 0
                        ? ((double) asset / previousSnapshotAsset - 1.0) * 100.0
                        : 0.0;
                rows.add(new StrategyBacktestReturn(
                        backtest,
                        date,
                        asset,
                        totalRt,
                        periodRt,
                        resolveBenchmarkReturn(MarketDataCommonSymbols.KOSPI, kospiBasePrice, date, benchmarkPriceCache),
                        resolveBenchmarkReturn(MarketDataCommonSymbols.KOSDAQ, kosdaqBasePrice, date, benchmarkPriceCache)
                ));
                previousSnapshotAsset = asset;
            }
            previousAsset = asset;
        }

        strategyBacktestReturnRepository.saveAll(rows);
        strategyBacktestStockRepository.saveAll(tradedSymbols.values().stream()
                .map(symbol -> new StrategyBacktestStock(backtest, symbol.getId(), symbol.getCode(), symbol.getName()))
                .toList());

        long finalAsset = previousAsset;
        long profit = finalAsset - backtest.getCapital();
        double totalReturn = ((double) finalAsset / backtest.getCapital() - 1.0) * 100.0;
        long totalDays = Math.max(1, ChronoUnit.DAYS.between(backtest.getStartDate(), backtest.getEndDate()));
        double years = totalDays / 365.0;
        double cagr = years > 0
                ? (Math.pow((double) finalAsset / backtest.getCapital(), 1.0 / years) - 1.0) * 100.0
                : totalReturn;
        double dailyAverage = dayReturns.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);

        backtest.markCompleted(
                dailyAverage,
                totalReturn,
                cagr,
                Math.abs(maxDrawdown),
                profit,
                finalAsset,
                OffsetDateTime.now()
        );

        log.info("[StrategyBacktest] one-year simulation done backtestId={} strategyId={} finalAsset={} profit={} totalReturn={} traded={}",
                backtest.getPublicId(),
                draft.getId(),
                finalAsset,
                profit,
                round(totalReturn),
                tradedSymbols.values().stream().map(Symbol::getCode).collect(Collectors.joining(", ")));
    }

    private void rebalance(
            StrategyBacktest backtest,
            LocalDate date,
            List<StrategySelectionService.CandidateSelection> ranked,
            PortfolioState portfolio,
            Map<Long, Symbol> tradedSymbols,
            Map<Long, NavigableMap<LocalDate, Double>> priceCache
    ) {
        Set<Long> targetIds = ranked.stream().map(item -> item.symbol().getId()).collect(Collectors.toCollection(LinkedHashSet::new));
        log.info("[StrategyBacktest] rebalance backtestId={} date={} targetCount={} holdingsBefore={} cashBefore={}",
                backtest.getPublicId(),
                date,
                targetIds.size(),
                portfolio.holdings.size(),
                Math.round(portfolio.cash));
        for (Long heldId : new ArrayList<>(portfolio.holdings.keySet())) {
            if (!targetIds.contains(heldId)) {
                liquidate(backtest, portfolio, heldId, date, priceCache);
            }
        }

        if (ranked.isEmpty()) {
            return;
        }

        double asset = currentAsset(portfolio, date, priceCache);
        double targetValue = asset / ranked.size();

        for (StrategySelectionService.CandidateSelection candidate : ranked) {
            Symbol symbol = candidate.symbol();
            double close = resolveClose(symbol.getId(), date, priceCache);
            if (close <= 0) {
                continue;
            }

            PositionState currentPosition = portfolio.holdings.get(symbol.getId());
            long currentShares = currentPosition != null ? currentPosition.quantity : 0L;
            double currentValue = currentShares * close;
            double deficit = targetValue - currentValue;
            if (deficit <= 0) {
                tradedSymbols.put(symbol.getId(), symbol);
                continue;
            }

            double buyPrice = close * (1.0 + backtest.getSlippageRate());
            long quantity = (long) Math.floor(deficit / (buyPrice * (1.0 + backtest.getFeeRate())));
            if (quantity <= 0) {
                tradedSymbols.put(symbol.getId(), symbol);
                continue;
            }

            double gross = quantity * buyPrice;
            double fee = gross * backtest.getFeeRate();
            double totalCost = gross + fee;
            if (totalCost > portfolio.cash) {
                quantity = (long) Math.floor(portfolio.cash / (buyPrice * (1.0 + backtest.getFeeRate())));
                if (quantity <= 0) {
                    tradedSymbols.put(symbol.getId(), symbol);
                    continue;
                }
                gross = quantity * buyPrice;
                fee = gross * backtest.getFeeRate();
                totalCost = gross + fee;
            }

            portfolio.cash -= totalCost;
            upsertPosition(portfolio, symbol.getId(), quantity, buyPrice);
            tradedSymbols.put(symbol.getId(), symbol);
        }
        log.info("[StrategyBacktest] rebalance applied backtestId={} date={} holdingsAfter={} cashAfter={} selected={}",
                backtest.getPublicId(),
                date,
                portfolio.holdings.size(),
                Math.round(portfolio.cash),
                ranked.stream().map(item -> item.symbol().getCode()).collect(Collectors.joining(", ")));
    }

    private void liquidate(
            StrategyBacktest backtest,
            PortfolioState portfolio,
            Long symbolId,
            LocalDate date,
            Map<Long, NavigableMap<LocalDate, Double>> priceCache
    ) {
        PositionState position = portfolio.holdings.remove(symbolId);
        if (position == null || position.quantity <= 0) {
            return;
        }
        double close = resolveClose(symbolId, date, priceCache);
        if (close <= 0) {
            return;
        }
        double sellPrice = close * (1.0 - backtest.getSlippageRate());
        double gross = position.quantity * sellPrice;
        double fee = gross * backtest.getFeeRate();
        portfolio.cash += gross - fee;
    }

    private double currentAsset(
            PortfolioState portfolio,
            LocalDate date,
            Map<Long, NavigableMap<LocalDate, Double>> priceCache
    ) {
        double asset = portfolio.cash;
        for (Map.Entry<Long, PositionState> entry : portfolio.holdings.entrySet()) {
            asset += entry.getValue().quantity * resolveClose(entry.getKey(), date, priceCache);
        }
        return asset;
    }

    private double resolveClose(Long symbolId, LocalDate date, Map<Long, NavigableMap<LocalDate, Double>> priceCache) {
        NavigableMap<LocalDate, Double> prices = priceCache.computeIfAbsent(symbolId, this::loadPrices);
        Map.Entry<LocalDate, Double> entry = prices.floorEntry(date);
        return entry != null && entry.getValue() != null ? entry.getValue() : 0.0;
    }

    private NavigableMap<LocalDate, Double> loadPrices(Long symbolId) {
        Instant from = Instant.parse("2000-01-01T00:00:00Z");
        Instant to = Instant.parse("2100-01-01T00:00:00Z");
        return candleRepository.findBySymbolIdAndTimeframeAndTsBetweenOrderByTsAsc(symbolId, CandleTimeframe.D, from, to).stream()
                .collect(Collectors.toMap(
                        candle -> candle.getTs().atZone(ZoneOffset.UTC).toLocalDate(),
                        candle -> candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose(),
                        (left, right) -> right,
                        TreeMap::new
                ));
    }

    private NavigableMap<LocalDate, Double> loadIndexPrices(String indexName) {
        Instant from = Instant.parse("2000-01-01T00:00:00Z");
        Instant to = Instant.parse("2100-01-01T00:00:00Z");
        return indexCandleRepository.findByIndexNameAndTsBetweenOrderByTsAsc(indexName, from, to).stream()
                .collect(Collectors.toMap(
                        candle -> candle.getTs().atZone(ZoneOffset.UTC).toLocalDate(),
                        candle -> candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose(),
                        (left, right) -> right,
                        TreeMap::new
                ));
    }

    private List<LocalDate> loadTradingDates(LocalDate startDate, LocalDate endDate) {
        Instant from = startDate.atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant to = endDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        return candleRepository.findDistinctTsByTimeframeAndTsBetweenOrderByTsAsc(CandleTimeframe.D, from, to).stream()
                .map(ts -> ts.atZone(ZoneOffset.UTC).toLocalDate())
                .toList();
    }

    private Set<LocalDate> resolveMonthlySnapshotDates(List<LocalDate> tradingDates, LocalDate requestedStartDate) {
        LinkedHashSet<LocalDate> snapshotDates = new LinkedHashSet<>();
        if (tradingDates.isEmpty()) {
            return snapshotDates;
        }

        LocalDate firstTradingDate = tradingDates.get(0);
        LocalDate lastTradingDate = tradingDates.get(tradingDates.size() - 1);
        LocalDate anchorDate = requestedStartDate != null ? requestedStartDate : firstTradingDate;
        LocalDate cursor = anchorDate.plusMonths(1);

        while (!cursor.isAfter(lastTradingDate)) {
            LocalDate snapshotDate = findFirstTradingDateOnOrAfter(tradingDates, cursor);
            if (snapshotDate == null) {
                break;
            }
            snapshotDates.add(snapshotDate);
            cursor = cursor.plusMonths(1);
        }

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

    private LocalDate nextRebalanceDate(LocalDate date, StrategyRebalanceCycle cycle) {
        return switch (cycle) {
            case WEEKLY -> date.plusWeeks(1);
            case BIWEEKLY -> date.plusWeeks(2);
            case QUARTERLY -> date.plusMonths(3);
            case MONTHLY -> date.plusMonths(1);
        };
    }

    private StrategyRebalanceCycle parseCycle(String raw) {
        try {
            return StrategyRebalanceCycle.valueOf(raw);
        } catch (Exception ignored) {
            return StrategyRebalanceCycle.MONTHLY;
        }
    }

    private String round(double value) {
        return String.format(Locale.US, "%.4f", value);
    }

    private void upsertPosition(PortfolioState portfolio, Long symbolId, long buyQuantity, double buyPrice) {
        PositionState existing = portfolio.holdings.get(symbolId);
        if (existing == null) {
            portfolio.holdings.put(symbolId, new PositionState(buyQuantity, buyPrice));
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
            PortfolioState portfolio,
            Map<Long, Symbol> tradedSymbols,
            Map<Long, NavigableMap<LocalDate, Double>> priceCache
    ) {
        long totalAsset = Math.round(currentAsset(portfolio, eventDate, priceCache));
        StrategyBacktestEvent event = strategyBacktestEventRepository.save(new StrategyBacktestEvent(
                backtest,
                eventDate,
                eventType,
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

            double closePrice = resolveClose(symbolId, eventDate, priceCache);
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

    private static class PortfolioState {
        private double cash;
        private final Map<Long, PositionState> holdings = new LinkedHashMap<>();

        private PortfolioState(long cash) {
            this.cash = cash;
        }
    }

    private static class PositionState {
        private long quantity;
        private double avgBuyPrice;

        private PositionState(long quantity, double avgBuyPrice) {
            this.quantity = quantity;
            this.avgBuyPrice = avgBuyPrice;
        }
    }
}
