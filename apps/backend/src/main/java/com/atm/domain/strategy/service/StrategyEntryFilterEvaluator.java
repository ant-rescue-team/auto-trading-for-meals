package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.symbol.entity.Symbol;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;

@Component
public class StrategyEntryFilterEvaluator {

    public boolean passes(Symbol symbol, List<Candle> history, EntryRuleConfigs configs) {
        if (configs == null || configs.isEmpty()) {
            return true;
        }

        if (configs.listedDaysMin() != null && history.size() < configs.listedDaysMin()) {
            return false;
        }

        if (configs.minPrice() != null) {
            Double latest = latestAdjClose(history);
            if (latest == null || latest < configs.minPrice()) {
                return false;
            }
        }

        if (configs.medianTradeValueDays() != null && configs.medianTradeValueMin() != null) {
            Double medianTradeValue = medianTradeValue(history, configs.medianTradeValueDays());
            if (medianTradeValue == null || medianTradeValue < configs.medianTradeValueMin()) {
                return false;
            }
        }

        if (configs.recentMinTradeValueDays() != null && configs.recentMinTradeValueMin() != null) {
            Double recentMinTradeValue = recentMinTradeValue(history, configs.recentMinTradeValueDays());
            if (recentMinTradeValue == null || recentMinTradeValue < configs.recentMinTradeValueMin()) {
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
        return last.getAdjClose() != null ? last.getAdjClose() : last.getClose();
    }

    Double medianTradeValue(List<Candle> history, int period) {
        if (history == null || period <= 0 || history.size() < period) {
            return null;
        }
        List<Double> values = history.subList(history.size() - period, history.size()).stream()
                .map(Candle::getTradeValue)
                .filter(value -> value != null && value > 0)
                .sorted(Comparator.naturalOrder())
                .toList();
        if (values.size() < period) {
            return null;
        }
        int mid = values.size() / 2;
        return values.size() % 2 == 0
                ? (values.get(mid - 1) + values.get(mid)) / 2.0
                : values.get(mid);
    }

    Double recentMinTradeValue(List<Candle> history, int period) {
        if (history == null || period <= 0 || history.size() < period) {
            return null;
        }
        return history.subList(history.size() - period, history.size()).stream()
                .map(Candle::getTradeValue)
                .filter(value -> value != null && value > 0)
                .min(Comparator.naturalOrder())
                .orElse(null);
    }

    public record EntryRuleConfigs(
            Integer medianTradeValueDays,
            Double medianTradeValueMin,
            Integer recentMinTradeValueDays,
            Double recentMinTradeValueMin,
            Integer listedDaysMin,
            Double minPrice
    ) {
        public static EntryRuleConfigs empty() {
            return new EntryRuleConfigs(null, null, null, null, null, null);
        }

        public boolean isEmpty() {
            return medianTradeValueDays == null
                    && medianTradeValueMin == null
                    && recentMinTradeValueDays == null
                    && recentMinTradeValueMin == null
                    && listedDaysMin == null
                    && minPrice == null;
        }
    }
}
