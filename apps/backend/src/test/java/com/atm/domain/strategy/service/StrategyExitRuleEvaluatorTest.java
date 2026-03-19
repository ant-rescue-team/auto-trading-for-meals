package com.atm.domain.strategy.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.NavigableMap;
import java.util.TreeMap;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

class StrategyExitRuleEvaluatorTest {

    private final StrategyExitRuleEvaluator evaluator = new StrategyExitRuleEvaluator();

    @Test
    void triggersAtrStopWhenCloseFallsBelowAtrStopPrice() {
        LocalDate start = LocalDate.of(2025, 3, 1);
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = flatCandles(start, 14, 100.0, 101.0, 99.0);
        candles.put(start.plusDays(14), candle(96.0, 96.0, 94.0, 95.0));

        StrategyExitRuleEvaluator.ExitTrigger trigger = evaluator.evaluate(
                1L,
                new StrategyExitRuleEvaluator.PositionState(100.0, start, 100.0),
                start.plusDays(14),
                new StrategyExitRuleEvaluator.ExitRuleConfigs(
                        new StrategyExitRuleEvaluator.ExitAtrStopConfig(2.0, 14),
                        null,
                        null,
                        null,
                        null
                ),
                candles
        );

        assertNotNull(trigger);
        assertEquals("STOP_LOSS", trigger.eventType());
    }

    @Test
    void triggersTrendBreakWhenCloseStaysBelowMovingAverageForConfiguredDays() {
        LocalDate start = LocalDate.of(2025, 3, 1);
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = flatCandles(start, 20, 100.0, 101.0, 99.0);
        candles.put(start.plusDays(20), candle(91.0, 92.0, 89.0, 90.0));
        candles.put(start.plusDays(21), candle(90.0, 91.0, 88.0, 89.0));

        StrategyExitRuleEvaluator.ExitTrigger trigger = evaluator.evaluate(
                1L,
                new StrategyExitRuleEvaluator.PositionState(80.0, start, 80.0),
                start.plusDays(21),
                new StrategyExitRuleEvaluator.ExitRuleConfigs(
                        null,
                        new StrategyExitRuleEvaluator.TrendBreakConfig(20, 2),
                        null,
                        null,
                        null
                ),
                candles
        );

        assertNotNull(trigger);
        assertEquals("TREND_BREAK", trigger.eventType());
    }

    @Test
    void triggersBreakoutFailureWhenCloseFallsBelowEntryReferenceWithinConfiguredWindow() {
        LocalDate start = LocalDate.of(2025, 3, 1);
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = flatCandles(start, 3, 100.0, 101.0, 99.0);
        candles.put(start.plusDays(3), candle(96.0, 97.0, 94.0, 95.0));

        StrategyExitRuleEvaluator.ExitTrigger trigger = evaluator.evaluate(
                1L,
                new StrategyExitRuleEvaluator.PositionState(100.0, start, 100.0),
                start.plusDays(3),
                new StrategyExitRuleEvaluator.ExitRuleConfigs(
                        null,
                        null,
                        null,
                        5,
                        null
                ),
                candles
        );

        assertNotNull(trigger);
        assertEquals("BREAKOUT_FAILURE", trigger.eventType());
    }

    @Test
    void triggersNoProgressWhenPriceNeverExceedsEntryReferenceByDeadline() {
        LocalDate start = LocalDate.of(2025, 3, 1);
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = flatCandles(start, 11, 99.0, 100.0, 98.0);

        StrategyExitRuleEvaluator.ExitTrigger trigger = evaluator.evaluate(
                1L,
                new StrategyExitRuleEvaluator.PositionState(100.0, start, 100.0),
                start.plusDays(10),
                new StrategyExitRuleEvaluator.ExitRuleConfigs(
                        null,
                        null,
                        null,
                        null,
                        10
                ),
                candles
        );

        assertNotNull(trigger);
        assertEquals("NO_PROGRESS", trigger.eventType());
    }

    @Test
    void triggersMaxHoldDaysWhenHoldingPeriodReachesConfiguredLimit() {
        LocalDate start = LocalDate.of(2025, 3, 1);
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = flatCandles(start, 21, 102.0, 103.0, 101.0);

        StrategyExitRuleEvaluator.ExitTrigger trigger = evaluator.evaluate(
                1L,
                new StrategyExitRuleEvaluator.PositionState(100.0, start, 100.0),
                start.plusDays(20),
                new StrategyExitRuleEvaluator.ExitRuleConfigs(
                        null,
                        null,
                        20,
                        null,
                        null
                ),
                candles
        );

        assertNotNull(trigger);
        assertEquals("MAX_HOLD_DAYS", trigger.eventType());
    }

    @Test
    void returnsNullWhenNoExitRuleIsSatisfied() {
        LocalDate start = LocalDate.of(2025, 3, 1);
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = flatCandles(start, 15, 105.0, 106.0, 104.0);

        StrategyExitRuleEvaluator.ExitTrigger trigger = evaluator.evaluate(
                1L,
                new StrategyExitRuleEvaluator.PositionState(100.0, start, 100.0),
                start.plusDays(14),
                new StrategyExitRuleEvaluator.ExitRuleConfigs(
                        new StrategyExitRuleEvaluator.ExitAtrStopConfig(2.0, 14),
                        null,
                        30,
                        5,
                        10
                ),
                candles
        );

        assertNull(trigger);
    }

    private NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> flatCandles(
            LocalDate start,
            int days,
            double close,
            double high,
            double low
    ) {
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = new TreeMap<>();
        for (int index = 0; index < days; index++) {
            candles.put(start.plusDays(index), candle(close, high, low, close));
        }
        return candles;
    }

    private StrategyExitRuleEvaluator.CandleSnapshot candle(double open, double high, double low, double close) {
        return new StrategyExitRuleEvaluator.CandleSnapshot(open, high, low, close);
    }
}
