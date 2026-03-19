package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StrategyEntryFilterEvaluatorTest {

    private final StrategyEntryFilterEvaluator evaluator = new StrategyEntryFilterEvaluator();

    @Test
    void passesMedianTradeValueFilterWhenMedianIsAboveThreshold() {
        List<Candle> history = candles(25, 6_000d, 1_600_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryFilterEvaluator.EntryRuleConfigs(20, 1_500_000_000d, null, null, null, null)
        );

        assertTrue(result);
    }

    @Test
    void failsRecentMinTradeValueFilterWhenAnyRecentTradeValueFallsBelowThreshold() {
        List<Candle> history = candles(10, 6_000d, 900_000_000d);
        history.set(history.size() - 1, candle(history.size() - 1, 6_000d, 200_000_000d));

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryFilterEvaluator.EntryRuleConfigs(null, null, 5, 700_000_000d, null, null)
        );

        assertFalse(result);
    }

    @Test
    void failsListedDaysFilterWhenTradingHistoryIsTooShort() {
        List<Candle> history = candles(100, 6_000d, 2_000_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryFilterEvaluator.EntryRuleConfigs(null, null, null, null, 120, null)
        );

        assertFalse(result);
    }

    @Test
    void failsMinPriceFilterWhenLatestPriceIsBelowThreshold() {
        List<Candle> history = candles(20, 4_000d, 2_000_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryFilterEvaluator.EntryRuleConfigs(null, null, null, null, null, 5_000d)
        );

        assertFalse(result);
    }

    @Test
    void passesWhenAllConfiguredEntryRulesAreSatisfied() {
        List<Candle> history = candles(130, 7_000d, 2_000_000_000d);

        boolean result = evaluator.passes(
                null,
                history,
                new StrategyEntryFilterEvaluator.EntryRuleConfigs(20, 1_500_000_000d, 5, 700_000_000d, 120, 5_000d)
        );

        assertTrue(result);
    }

    private List<Candle> candles(int count, double close, double tradeValue) {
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
                .high(close + 100)
                .low(close - 100)
                .close(close)
                .adjClose(close)
                .tradeValue(tradeValue)
                .build();
    }
}
