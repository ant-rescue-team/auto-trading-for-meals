package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.strategy.entity.StrategySymbolDailyFeature;
import com.atm.domain.strategy.repository.StrategySymbolDailyFeatureRepository;
import com.atm.domain.symbol.entity.Symbol;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class StrategySymbolFeatureCacheService {

    private static final int BASE_WINDOW_DAYS = 1;

    private final StrategySymbolDailyFeatureRepository strategySymbolDailyFeatureRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public FeatureSnapshot getOrCompute(
            List<Symbol> symbols,
            LocalDate tradeDate,
            Set<Integer> requestedWindows,
            Map<Long, List<Candle>> candleHistoryMap
    ) {
        if (symbols == null || symbols.isEmpty() || tradeDate == null) {
            return FeatureSnapshot.empty();
        }

        List<Long> symbolIds = symbols.stream()
                .map(Symbol::getId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (symbolIds.isEmpty()) {
            return FeatureSnapshot.empty();
        }

        List<Integer> windows = normalizeWindows(requestedWindows);
        List<StrategySymbolDailyFeature> existing = strategySymbolDailyFeatureRepository
                .findBySymbolIdInAndTradeDateAndWindowDaysIn(symbolIds, tradeDate, windows);

        Map<Long, Map<Integer, StrategySymbolDailyFeature>> merged = new HashMap<>();
        for (StrategySymbolDailyFeature feature : existing) {
            merged.computeIfAbsent(feature.getSymbolId(), ignored -> new HashMap<>())
                    .put(feature.getWindowDays(), feature);
        }

        List<StrategySymbolDailyFeature> missing = new ArrayList<>();
        for (Long symbolId : symbolIds) {
            Map<Integer, StrategySymbolDailyFeature> featureByWindow =
                    merged.computeIfAbsent(symbolId, ignored -> new HashMap<>());
            List<Candle> history = candleHistoryMap != null
                    ? candleHistoryMap.getOrDefault(symbolId, List.of())
                    : List.of();
            DailySlice slice = buildSlice(history, tradeDate);
            for (Integer window : windows) {
                if (featureByWindow.containsKey(window)) {
                    continue;
                }
                StrategySymbolDailyFeature computed = computeFeature(symbolId, tradeDate, window, slice);
                featureByWindow.put(window, computed);
                missing.add(computed);
            }
        }

        if (!missing.isEmpty()) {
            try {
                strategySymbolDailyFeatureRepository.saveAll(missing);
            } catch (DataIntegrityViolationException exception) {
                // Another request may have inserted the same key simultaneously.
                log.debug("[StrategyFeatureCache] duplicate insert ignored tradeDate={} rows={} reason={}",
                        tradeDate, missing.size(), exception.getMessage());
            }
        }

        return new FeatureSnapshot(merged);
    }

    private List<Integer> normalizeWindows(Set<Integer> requestedWindows) {
        LinkedHashSet<Integer> windows = new LinkedHashSet<>();
        windows.add(BASE_WINDOW_DAYS);
        if (requestedWindows != null) {
            requestedWindows.stream()
                    .filter(Objects::nonNull)
                    .filter(window -> window > 0)
                    .forEach(windows::add);
        }
        return List.copyOf(windows);
    }

    private DailySlice buildSlice(List<Candle> history, LocalDate tradeDate) {
        if (history == null || history.isEmpty()) {
            return new DailySlice(0, null, List.of());
        }
        int listedDays = 0;
        Double closePrice = null;
        List<Double> tradeValues = new ArrayList<>();
        for (Candle candle : history) {
            LocalDate candleDate = candle.getTs().atZone(ZoneOffset.UTC).toLocalDate();
            if (candleDate.isAfter(tradeDate)) {
                break;
            }
            listedDays++;
            closePrice = candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose();
            tradeValues.add(candle.getTradeValue());
        }
        return new DailySlice(listedDays, closePrice, tradeValues);
    }

    private StrategySymbolDailyFeature computeFeature(
            Long symbolId,
            LocalDate tradeDate,
            Integer windowDays,
            DailySlice slice
    ) {
        int listedDays = slice.listedDays();
        Double closePrice = slice.closePrice();

        List<Double> sample = resolveWindowSample(slice.tradeValues(), windowDays);
        Double medianNonNull = median(sample, false, windowDays);
        Double medianPositive = median(sample, true, windowDays);
        Double recentMinPositive = min(sample, true, windowDays);

        return new StrategySymbolDailyFeature(
                symbolId,
                tradeDate,
                windowDays,
                closePrice,
                listedDays,
                medianNonNull,
                medianPositive,
                recentMinPositive
        );
    }

    private List<Double> resolveWindowSample(List<Double> tradeValues, int windowDays) {
        if (tradeValues == null || windowDays <= 0 || tradeValues.size() < windowDays) {
            return List.of();
        }
        return tradeValues.subList(tradeValues.size() - windowDays, tradeValues.size());
    }

    private Double median(List<Double> sample, boolean positiveOnly, int requiredSize) {
        if (sample == null || sample.size() < requiredSize || requiredSize <= 0) {
            return null;
        }
        List<Double> values = sample.stream()
                .filter(Objects::nonNull)
                .filter(value -> !positiveOnly || value > 0)
                .sorted()
                .toList();
        if (values.size() < requiredSize) {
            return null;
        }
        int mid = values.size() / 2;
        if (values.size() % 2 == 0) {
            return (values.get(mid - 1) + values.get(mid)) / 2.0;
        }
        return values.get(mid);
    }

    private Double min(List<Double> sample, boolean positiveOnly, int requiredSize) {
        if (sample == null || sample.size() < requiredSize || requiredSize <= 0) {
            return null;
        }
        List<Double> values = sample.stream()
                .filter(Objects::nonNull)
                .filter(value -> !positiveOnly || value > 0)
                .toList();
        if (values.size() < requiredSize) {
            return null;
        }
        return Collections.min(values);
    }

    private record DailySlice(int listedDays, Double closePrice, List<Double> tradeValues) {
    }

    public static class FeatureSnapshot {
        private static final FeatureSnapshot EMPTY = new FeatureSnapshot(Map.of());
        private final Map<Long, Map<Integer, StrategySymbolDailyFeature>> featureBySymbol;

        private FeatureSnapshot(Map<Long, Map<Integer, StrategySymbolDailyFeature>> featureBySymbol) {
            this.featureBySymbol = featureBySymbol;
        }

        public static FeatureSnapshot empty() {
            return EMPTY;
        }

        public Integer listedDays(Long symbolId) {
            StrategySymbolDailyFeature base = resolve(symbolId, BASE_WINDOW_DAYS);
            return base != null ? base.getListedDays() : null;
        }

        public Double closePrice(Long symbolId) {
            StrategySymbolDailyFeature base = resolve(symbolId, BASE_WINDOW_DAYS);
            return base != null ? base.getClosePrice() : null;
        }

        public Double medianTradeValueNonNull(Long symbolId, Integer windowDays) {
            StrategySymbolDailyFeature feature = resolve(symbolId, windowDays);
            return feature != null ? feature.getMedianTradeValueNonNull() : null;
        }

        public Double medianTradeValuePositive(Long symbolId, Integer windowDays) {
            StrategySymbolDailyFeature feature = resolve(symbolId, windowDays);
            return feature != null ? feature.getMedianTradeValuePositive() : null;
        }

        public Double recentMinTradeValuePositive(Long symbolId, Integer windowDays) {
            StrategySymbolDailyFeature feature = resolve(symbolId, windowDays);
            return feature != null ? feature.getRecentMinTradeValuePositive() : null;
        }

        private StrategySymbolDailyFeature resolve(Long symbolId, Integer windowDays) {
            if (symbolId == null || windowDays == null) {
                return null;
            }
            Map<Integer, StrategySymbolDailyFeature> byWindow = featureBySymbol.get(symbolId);
            if (byWindow == null || byWindow.isEmpty()) {
                return null;
            }
            return byWindow.get(windowDays);
        }
    }
}
