package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.symbol.entity.Symbol;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;

@Component
public class StrategyEntryConditionEvaluator {

    public boolean passes(Symbol symbol, List<Candle> history, EntryConditionConfigs configs) {
        if (configs == null || configs.isEmpty()) {
            return true;
        }

        if (configs.priceOverMaPeriod() != null) {
            Double latest = latestAdjClose(history);
            Double ma = movingAverage(history, configs.priceOverMaPeriod());
            if (latest == null || ma == null || latest <= ma) {
                return false;
            }
        }

        if (configs.maBullishShortPeriod() != null && configs.maBullishLongPeriod() != null) {
            Double shortMa = movingAverage(history, configs.maBullishShortPeriod());
            Double longMa = movingAverage(history, configs.maBullishLongPeriod());
            if (shortMa == null || longMa == null || shortMa <= longMa) {
                return false;
            }
        }

        if (configs.momentumScoreMin() != null) {
            Double score = momentumScore(history);
            if (score == null || score < configs.momentumScoreMin()) {
                return false;
            }
        }

        if (configs.newHighProximityWindow() != null && configs.newHighProximityMin() != null) {
            Double proximity = newHighProximity(history, configs.newHighProximityWindow());
            if (proximity == null || proximity < configs.newHighProximityMin()) {
                return false;
            }
        }

        if (configs.breakoutConfirmationWindow() != null) {
            Boolean breakout = breakoutConfirmation(history, configs.breakoutConfirmationWindow());
            if (breakout == null || !breakout) {
                return false;
            }
        }

        if (configs.relativeTradeValuePeriod() != null && configs.relativeTradeValueMin() != null) {
            Double relative = relativeTradeValue(history, configs.relativeTradeValuePeriod());
            if (relative == null || relative < configs.relativeTradeValueMin()) {
                return false;
            }
        }

        return true;
    }

    Double latestAdjClose(List<Candle> history) {
        if (history == null || history.isEmpty()) {
            return null;
        }
        Candle last = history.get(history.size() - 1);
        return adjClose(last);
    }

    Double movingAverage(List<Candle> history, int period) {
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

    Double trailingReturn(List<Candle> history, int days) {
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

    Double momentumScore(List<Candle> history) {
        Double ret20 = trailingReturn(history, 20);
        Double ret60 = trailingReturn(history, 60);
        Double ret120 = trailingReturn(history, 120);
        if (ret20 == null || ret60 == null || ret120 == null) {
            return null;
        }
        return ret20 * 0.5 + ret60 * 0.3 + ret120 * 0.2;
    }

    Double newHighProximity(List<Candle> history, int window) {
        if (history == null || history.isEmpty() || window <= 0 || history.size() < window) {
            return null;
        }
        List<Candle> sample = history.subList(history.size() - window, history.size());
        Double latest = adjClose(sample.get(sample.size() - 1));
        double hhv = sample.stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .max()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(hhv) || hhv <= 0) {
            return null;
        }
        return latest / hhv;
    }

    Boolean breakoutConfirmation(List<Candle> history, int window) {
        if (history == null || window <= 0 || history.size() < window + 1) {
            return null;
        }
        Double latest = adjClose(history.get(history.size() - 1));
        double prevHigh = history.subList(history.size() - window - 1, history.size() - 1).stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .max()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(prevHigh)) {
            return null;
        }
        return latest > prevHigh;
    }

    Double relativeTradeValue(List<Candle> history, int period) {
        if (history == null || period <= 0 || history.size() < period) {
            return null;
        }
        List<Candle> sample = history.subList(history.size() - period, history.size());
        Double latest = sample.get(sample.size() - 1).getTradeValue();
        double average = sample.stream()
                .map(Candle::getTradeValue)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .average()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(average) || average <= 0) {
            return null;
        }
        return latest / average;
    }

    private Double adjClose(Candle candle) {
        return candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose();
    }

    public record EntryConditionConfigs(
            Integer priceOverMaPeriod,
            Integer maBullishShortPeriod,
            Integer maBullishLongPeriod,
            Double momentumScoreMin,
            Integer newHighProximityWindow,
            Double newHighProximityMin,
            Integer breakoutConfirmationWindow,
            Integer relativeTradeValuePeriod,
            Double relativeTradeValueMin
    ) {
        public static EntryConditionConfigs empty() {
            return new EntryConditionConfigs(null, null, null, null, null, null, null, null, null);
        }

        public boolean isEmpty() {
            return priceOverMaPeriod == null
                    && maBullishShortPeriod == null
                    && maBullishLongPeriod == null
                    && momentumScoreMin == null
                    && newHighProximityWindow == null
                    && newHighProximityMin == null
                    && breakoutConfirmationWindow == null
                    && relativeTradeValuePeriod == null
                    && relativeTradeValueMin == null;
        }
    }
}
