package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.symbol.entity.Symbol;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Component
public class StrategyRiskFilterEvaluator {

    public List<Symbol> apply(
            List<Symbol> candidates,
            List<Symbol> universeSymbols,
            Map<Long, List<Candle>> candleHistoryMap,
            RegimeRuleConfigs configs
    ) {
        if (configs == null || configs.isEmpty()) {
            return candidates;
        }

        if (configs.marketBreadthMa60Min() != null) {
            Double breadth = marketBreadth(universeSymbols, candleHistoryMap, 60);
            if (breadth == null || breadth < configs.marketBreadthMa60Min()) {
                return List.of();
            }
        }

        if (configs.marketBreadthMa20Min() != null) {
            Double breadth = marketBreadth(universeSymbols, candleHistoryMap, 20);
            if (breadth == null || breadth < configs.marketBreadthMa20Min()) {
                return List.of();
            }
        }

        if (configs.newHighNewLowRatioWindow() != null && configs.newHighNewLowRatioMin() != null) {
            Double ratio = newHighNewLowRatio(universeSymbols, candleHistoryMap, configs.newHighNewLowRatioWindow());
            if (ratio == null || ratio < configs.newHighNewLowRatioMin()) {
                return List.of();
            }
        }

        Map<String, Double> sectorBreadthMap = configs.sectorBreadthPeriod() != null && configs.sectorBreadthMin() != null
                ? buildSectorBreadth(universeSymbols, candleHistoryMap, configs.sectorBreadthPeriod())
                : Map.of();
        Map<String, Double> sectorStrengthMap = configs.sectorStrengthPeriod() != null && configs.sectorStrengthMin() != null
                ? buildSectorStrength(universeSymbols, candleHistoryMap, configs.sectorStrengthPeriod())
                : Map.of();

        return candidates.stream()
                .filter(symbol -> passesSectorBreadth(symbol, sectorBreadthMap, configs))
                .filter(symbol -> passesSectorStrength(symbol, sectorStrengthMap, configs))
                .toList();
    }

    Double marketBreadth(List<Symbol> universeSymbols, Map<Long, List<Candle>> candleHistoryMap, int period) {
        if (universeSymbols == null || universeSymbols.isEmpty()) {
            return null;
        }
        int total = 0;
        int passed = 0;
        for (Symbol symbol : universeSymbols) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Double latest = latestAdjClose(history);
            Double ma = movingAverage(history, period);
            if (latest == null || ma == null || ma <= 0) {
                continue;
            }
            total += 1;
            if (latest > ma) {
                passed += 1;
            }
        }
        if (total == 0) {
            return null;
        }
        return (double) passed / total;
    }

    Double newHighNewLowRatio(List<Symbol> universeSymbols, Map<Long, List<Candle>> candleHistoryMap, int window) {
        if (universeSymbols == null || universeSymbols.isEmpty() || window <= 0) {
            return null;
        }
        int newHighCount = 0;
        int newLowCount = 0;
        int valid = 0;
        for (Symbol symbol : universeSymbols) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Boolean isNewHigh = isNewHigh(history, window);
            Boolean isNewLow = isNewLow(history, window);
            if (isNewHigh == null || isNewLow == null) {
                continue;
            }
            valid += 1;
            if (isNewHigh) {
                newHighCount += 1;
            }
            if (isNewLow) {
                newLowCount += 1;
            }
        }
        if (valid == 0) {
            return null;
        }
        if (newLowCount == 0) {
            return newHighCount > 0 ? Double.POSITIVE_INFINITY : 0.0;
        }
        return (double) newHighCount / newLowCount;
    }

    Map<String, Double> buildSectorBreadth(List<Symbol> universeSymbols, Map<Long, List<Candle>> candleHistoryMap, int period) {
        Map<String, Integer> totals = new HashMap<>();
        Map<String, Integer> passes = new HashMap<>();
        for (Symbol symbol : universeSymbols) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Double latest = latestAdjClose(history);
            Double ma = movingAverage(history, period);
            if (latest == null || ma == null || ma <= 0) {
                continue;
            }
            String key = sectorKey(symbol);
            totals.merge(key, 1, Integer::sum);
            if (latest > ma) {
                passes.merge(key, 1, Integer::sum);
            }
        }

        Map<String, Double> result = new HashMap<>();
        totals.forEach((key, total) -> result.put(key, total > 0 ? (double) passes.getOrDefault(key, 0) / total : 0.0));
        return result;
    }

    Map<String, Double> buildSectorStrength(List<Symbol> universeSymbols, Map<Long, List<Candle>> candleHistoryMap, int period) {
        Map<String, Double> totals = new HashMap<>();
        Map<String, Integer> counts = new HashMap<>();
        for (Symbol symbol : universeSymbols) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Double score = trailingReturn(history, period);
            if (score == null) {
                continue;
            }
            String key = sectorKey(symbol);
            totals.merge(key, score, Double::sum);
            counts.merge(key, 1, Integer::sum);
        }

        Map<String, Double> result = new HashMap<>();
        totals.forEach((key, total) -> result.put(key, total / counts.getOrDefault(key, 1)));
        return result;
    }

    private boolean passesSectorBreadth(Symbol symbol, Map<String, Double> sectorBreadthMap, RegimeRuleConfigs configs) {
        if (configs.sectorBreadthPeriod() == null || configs.sectorBreadthMin() == null) {
            return true;
        }
        Double breadth = sectorBreadthMap.get(sectorKey(symbol));
        return breadth != null && breadth >= configs.sectorBreadthMin();
    }

    private boolean passesSectorStrength(Symbol symbol, Map<String, Double> sectorStrengthMap, RegimeRuleConfigs configs) {
        if (configs.sectorStrengthPeriod() == null || configs.sectorStrengthMin() == null) {
            return true;
        }
        Double strength = sectorStrengthMap.get(sectorKey(symbol));
        return strength != null && strength >= configs.sectorStrengthMin();
    }

    private Double latestAdjClose(List<Candle> history) {
        if (history == null || history.isEmpty()) {
            return null;
        }
        Candle last = history.get(history.size() - 1);
        return adjClose(last);
    }

    private Double movingAverage(List<Candle> history, int period) {
        if (history == null || period <= 0 || history.size() < period) {
            return null;
        }
        return history.subList(history.size() - period, history.size()).stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .average()
                .orElse(Double.NaN);
    }

    private Double trailingReturn(List<Candle> history, int days) {
        if (history == null || history.size() <= days) {
            return null;
        }
        Double latest = adjClose(history.get(history.size() - 1));
        Double base = adjClose(history.get(history.size() - 1 - days));
        if (latest == null || base == null || base <= 0) {
            return null;
        }
        return (latest / base - 1.0) * 100.0;
    }

    private Boolean isNewHigh(List<Candle> history, int window) {
        if (history == null || history.size() < window + 1) {
            return null;
        }
        Double latest = adjClose(history.get(history.size() - 1));
        double previousHigh = history.subList(history.size() - window - 1, history.size() - 1).stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .max()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(previousHigh)) {
            return null;
        }
        return latest > previousHigh;
    }

    private Boolean isNewLow(List<Candle> history, int window) {
        if (history == null || history.size() < window + 1) {
            return null;
        }
        Double latest = adjClose(history.get(history.size() - 1));
        double previousLow = history.subList(history.size() - window - 1, history.size() - 1).stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .min()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(previousLow)) {
            return null;
        }
        return latest < previousLow;
    }

    private String sectorKey(Symbol symbol) {
        String major = symbol.getSectorMajor() == null ? "" : symbol.getSectorMajor().trim();
        String sector = symbol.getSector() == null ? "" : symbol.getSector().trim();
        return major + "::" + sector;
    }

    private Double adjClose(Candle candle) {
        return candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose();
    }

    public record RegimeRuleConfigs(
            Double marketBreadthMa60Min,
            Double marketBreadthMa20Min,
            Integer newHighNewLowRatioWindow,
            Double newHighNewLowRatioMin,
            Integer sectorBreadthPeriod,
            Double sectorBreadthMin,
            Integer sectorStrengthPeriod,
            Double sectorStrengthMin
    ) {
        public static RegimeRuleConfigs empty() {
            return new RegimeRuleConfigs(null, null, null, null, null, null, null, null);
        }

        public boolean isEmpty() {
            return marketBreadthMa60Min == null
                    && marketBreadthMa20Min == null
                    && newHighNewLowRatioWindow == null
                    && newHighNewLowRatioMin == null
                    && sectorBreadthPeriod == null
                    && sectorBreadthMin == null
                    && sectorStrengthPeriod == null
                    && sectorStrengthMin == null;
        }
    }
}
