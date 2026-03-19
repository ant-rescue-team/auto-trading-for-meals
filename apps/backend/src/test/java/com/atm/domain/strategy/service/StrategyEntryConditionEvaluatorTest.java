package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StrategyEntryConditionEvaluatorTest {

    private final StrategyEntryConditionEvaluator evaluator = new StrategyEntryConditionEvaluator();

    @Test
    void passesPriceOverMovingAverageCondition() {
        List<Candle> history = trendingCandles(80, 100, 2, 1_000_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryConditionEvaluator.EntryConditionConfigs(60, null, null, null, null, null, null, null, null)
        );

        assertTrue(result);
    }

    @Test
    void passesMaBullishCondition() {
        List<Candle> history = trendingCandles(90, 100, 2, 1_000_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryConditionEvaluator.EntryConditionConfigs(null, 20, 60, null, null, null, null, null, null)
        );

        assertTrue(result);
    }

    @Test
    void passesMomentumScoreCondition() {
        List<Candle> history = trendingCandles(140, 100, 2, 1_000_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryConditionEvaluator.EntryConditionConfigs(null, null, null, 20d, null, null, null, null, null)
        );

        assertTrue(result);
    }

    @Test
    void passesNewHighProximityCondition() {
        List<Candle> history = flatCandles(260, 100d, 1_000_000_000d);
        history.set(history.size() - 1, candle(history.size() - 1, 99d, 1_000_000_000d));

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryConditionEvaluator.EntryConditionConfigs(null, null, null, null, 252, 0.95d, null, null, null)
        );

        assertTrue(result);
    }

    @Test
    void passesBreakoutConfirmationCondition() {
        List<Candle> history = flatCandles(61, 100d, 1_000_000_000d);
        history.set(history.size() - 1, candle(history.size() - 1, 110d, 1_000_000_000d));

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryConditionEvaluator.EntryConditionConfigs(null, null, null, null, null, null, 60, null, null)
        );

        assertTrue(result);
    }

    @Test
    void passesRelativeTradeValueCondition() {
        List<Candle> history = flatCandles(20, 100d, 1_000_000_000d);
        history.set(history.size() - 1, candle(history.size() - 1, 100d, 2_000_000_000d));

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryConditionEvaluator.EntryConditionConfigs(null, null, null, null, null, null, null, 20, 1.5d)
        );

        assertTrue(result);
    }

    @Test
    void failsWhenOneOfConfiguredEntryConditionsIsNotSatisfied() {
        List<Candle> history = trendingCandles(140, 100, 2, 1_000_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryConditionEvaluator.EntryConditionConfigs(60, 20, 60, 20d, null, null, null, 20, 3.0d)
        );

        assertFalse(result);
    }

    private List<Candle> trendingCandles(int count, double startClose, double step, double tradeValue) {
        List<Candle> candles = new ArrayList<>();
        for (int index = 0; index < count; index++) {
            candles.add(candle(index, startClose + step * index, tradeValue));
        }
        return candles;
    }

    private List<Candle> flatCandles(int count, double close, double tradeValue) {
        List<Candle> candles = new ArrayList<>();
        for (int index = 0; index < count; index++) {
            candles.add(candle(index, close, tradeValue));
        }
        return candles;
    }

    private Candle candle(int dayOffset, double close, double tradeValue) {
        return Candle.builder()
                .symbolId(1L)
                .timeframe(CandleTimeframe.D)
                .ts(Instant.parse("2025-03-01T00:00:00Z").plusSeconds(86_400L * dayOffset))
                .open(close)
                .high(close + 1)
                .low(close - 1)
                .close(close)
                .adjClose(close)
                .tradeValue(tradeValue)
                .build();
    }
}
