package com.atm.domain.strategy.service;

import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Objects;

@Component
public class StrategyExitRuleEvaluator {

    public ExitTrigger evaluate(
            Long symbolId,
            PositionState position,
            LocalDate date,
            ExitRuleConfigs configs,
            NavigableMap<LocalDate, CandleSnapshot> candles
    ) {
        double close = resolveClose(date, candles);
        if (close <= 0) {
            return null;
        }

        if (configs.atrStop() != null) {
            double atr = resolveAtr(date, configs.atrStop().period(), candles);
            if (atr > 0) {
                double stopPrice = position.avgBuyPrice() - (configs.atrStop().multiplier() * atr);
                if (close <= stopPrice) {
                    return new ExitTrigger(
                            "STOP_LOSS",
                            String.format(Locale.US, "close=%.4f stopPrice=%.4f atr=%.4f", close, stopPrice, atr)
                    );
                }
            }
        }

        if (configs.trendBreak() != null
                && isBelowMovingAverageConsecutively(date, configs.trendBreak().maPeriod(), configs.trendBreak().consecutiveDays(), candles)) {
            return new ExitTrigger(
                    "TREND_BREAK",
                    String.format(Locale.US, "close below MA%s for %s days",
                            configs.trendBreak().maPeriod(),
                            configs.trendBreak().consecutiveDays())
            );
        }

        int holdingDays = resolveHoldingTradingDays(position.entryDate(), date, candles);
        if (configs.breakoutFailureDays() != null
                && holdingDays > 0
                && holdingDays <= configs.breakoutFailureDays()
                && close < position.entryReferencePrice()) {
            return new ExitTrigger(
                    "BREAKOUT_FAILURE",
                    String.format(Locale.US, "holdingDays=%s close=%.4f entryReference=%.4f",
                            holdingDays, close, position.entryReferencePrice())
            );
        }

        if (configs.noProgressDays() != null
                && holdingDays >= configs.noProgressDays()
                && !hasMadeProgress(position.entryDate(), date, position.entryReferencePrice(), candles)) {
            return new ExitTrigger(
                    "NO_PROGRESS",
                    String.format(Locale.US, "holdingDays=%s entryReference=%.4f", holdingDays, position.entryReferencePrice())
            );
        }

        if (configs.maxHoldDays() != null && holdingDays >= configs.maxHoldDays()) {
            return new ExitTrigger(
                    "MAX_HOLD_DAYS",
                    String.format(Locale.US, "holdingDays=%s max=%s", holdingDays, configs.maxHoldDays())
            );
        }

        return null;
    }

    double resolveClose(LocalDate date, NavigableMap<LocalDate, CandleSnapshot> candles) {
        Map.Entry<LocalDate, CandleSnapshot> entry = candles.floorEntry(date);
        return entry != null && entry.getValue() != null && entry.getValue().close() != null
                ? entry.getValue().close()
                : 0.0;
    }

    double resolveAtr(LocalDate date, int period, NavigableMap<LocalDate, CandleSnapshot> candles) {
        if (period <= 0) {
            return 0.0;
        }
        List<CandleSnapshot> history = new ArrayList<>(candles.headMap(date, true).values());
        if (history.size() < 2) {
            return 0.0;
        }

        int startIndex = Math.max(1, history.size() - period);
        double sum = 0.0;
        int count = 0;
        for (int index = startIndex; index < history.size(); index++) {
            CandleSnapshot current = history.get(index);
            CandleSnapshot previous = history.get(index - 1);
            if (current.high() == null || current.low() == null || previous.close() == null) {
                continue;
            }
            double trueRange = Math.max(
                    current.high() - current.low(),
                    Math.max(Math.abs(current.high() - previous.close()), Math.abs(current.low() - previous.close()))
            );
            sum += trueRange;
            count++;
        }
        return count > 0 ? sum / count : 0.0;
    }

    boolean isBelowMovingAverageConsecutively(
            LocalDate date,
            int maPeriod,
            int consecutiveDays,
            NavigableMap<LocalDate, CandleSnapshot> candles
    ) {
        if (maPeriod <= 0 || consecutiveDays <= 0) {
            return false;
        }
        List<LocalDate> dates = new ArrayList<>(candles.headMap(date, true).keySet());
        if (dates.size() < consecutiveDays) {
            return false;
        }
        for (int offset = 0; offset < consecutiveDays; offset++) {
            LocalDate sampleDate = dates.get(dates.size() - 1 - offset);
            double sampleClose = resolveClose(sampleDate, candles);
            Double sampleMa = resolveMovingAverage(sampleDate, maPeriod, candles);
            if (sampleClose <= 0 || sampleMa == null || sampleClose >= sampleMa) {
                return false;
            }
        }
        return true;
    }

    Double resolveMovingAverage(LocalDate date, int period, NavigableMap<LocalDate, CandleSnapshot> candles) {
        if (period <= 0) {
            return null;
        }
        List<CandleSnapshot> history = new ArrayList<>(candles.headMap(date, true).values());
        if (history.size() < period) {
            return null;
        }
        double sum = 0.0;
        for (int index = history.size() - period; index < history.size(); index++) {
            Double close = history.get(index).close();
            if (close == null) {
                return null;
            }
            sum += close;
        }
        return sum / period;
    }

    int resolveHoldingTradingDays(LocalDate entryDate, LocalDate date, NavigableMap<LocalDate, CandleSnapshot> candles) {
        if (entryDate == null || date.isBefore(entryDate)) {
            return 0;
        }
        return candles.subMap(entryDate, true, date, true).size();
    }

    boolean hasMadeProgress(
            LocalDate entryDate,
            LocalDate date,
            double entryReferencePrice,
            NavigableMap<LocalDate, CandleSnapshot> candles
    ) {
        return candles.subMap(entryDate, true, date, true).values().stream()
                .map(CandleSnapshot::close)
                .filter(Objects::nonNull)
                .anyMatch(close -> close > entryReferencePrice);
    }

    public record CandleSnapshot(Double open, Double high, Double low, Double close) {
    }

    public record PositionState(double avgBuyPrice, LocalDate entryDate, double entryReferencePrice) {
    }

    public record ExitAtrStopConfig(double multiplier, int period) {
    }

    public record TrendBreakConfig(int maPeriod, int consecutiveDays) {
    }

    public record ExitRuleConfigs(
            ExitAtrStopConfig atrStop,
            TrendBreakConfig trendBreak,
            Integer maxHoldDays,
            Integer breakoutFailureDays,
            Integer noProgressDays
    ) {
    }

    public record ExitTrigger(String eventType, String detail) {
    }
}
