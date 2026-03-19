package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StrategyRiskFilterEvaluatorTest {

    private final StrategyRiskFilterEvaluator evaluator = new StrategyRiskFilterEvaluator();

    @Test
    void filtersOutAllCandidatesWhenMa60BreadthFallsBelowThreshold() {
        Symbol a = symbol(1L, "AAA", "IT", "반도체");
        Symbol b = symbol(2L, "BBB", "금융", "은행");
        List<Symbol> universe = List.of(a, b);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, trendingCandles(80, 100, 2, 1_000_000_000d));
        history.put(2L, trendingCandles(80, 300, -2, 1_000_000_000d));

        List<Symbol> result = evaluator.apply(
                universe,
                universe,
                history,
                new StrategyRiskFilterEvaluator.RegimeRuleConfigs(0.60d, null, null, null, null, null, null, null)
        );

        assertTrue(result.isEmpty());
    }

    @Test
    void filtersOutAllCandidatesWhenNewHighNewLowRatioFallsBelowThreshold() {
        Symbol a = symbol(1L, "AAA", "IT", "반도체");
        Symbol b = symbol(2L, "BBB", "금융", "은행");
        Symbol c = symbol(3L, "CCC", "제조", "기계");
        List<Symbol> universe = List.of(a, b, c);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, breakoutHighCandles(30, 100d));
        history.put(2L, breakoutLowCandles(30, 100d));
        history.put(3L, breakoutLowCandles(30, 100d));

        List<Symbol> result = evaluator.apply(
                universe,
                universe,
                history,
                new StrategyRiskFilterEvaluator.RegimeRuleConfigs(null, null, 20, 1.50d, null, null, null, null)
        );

        assertTrue(result.isEmpty());
    }

    @Test
    void keepsOnlyCandidatesInStrongBreadthSector() {
        Symbol strongA = symbol(1L, "AAA", "IT", "반도체");
        Symbol strongB = symbol(2L, "AAB", "IT", "반도체");
        Symbol weakA = symbol(3L, "BBB", "금융", "은행");
        Symbol weakB = symbol(4L, "BBC", "금융", "은행");
        List<Symbol> universe = List.of(strongA, strongB, weakA, weakB);
        List<Symbol> candidates = List.of(strongA, weakA);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, trendingCandles(40, 100, 2, 1_000_000_000d));
        history.put(2L, trendingCandles(40, 120, 2, 1_000_000_000d));
        history.put(3L, trendingCandles(40, 300, -2, 1_000_000_000d));
        history.put(4L, trendingCandles(40, 320, -2, 1_000_000_000d));

        List<Symbol> result = evaluator.apply(
                candidates,
                universe,
                history,
                new StrategyRiskFilterEvaluator.RegimeRuleConfigs(null, null, null, null, 20, 0.60d, null, null)
        );

        assertEquals(List.of(strongA), result);
    }

    @Test
    void keepsOnlyCandidatesInStrongReturnSector() {
        Symbol strongA = symbol(1L, "AAA", "IT", "반도체");
        Symbol strongB = symbol(2L, "AAB", "IT", "반도체");
        Symbol weakA = symbol(3L, "BBB", "금융", "은행");
        Symbol weakB = symbol(4L, "BBC", "금융", "은행");
        List<Symbol> universe = List.of(strongA, strongB, weakA, weakB);
        List<Symbol> candidates = List.of(strongA, weakA);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, trendingCandles(100, 100, 2, 1_000_000_000d));
        history.put(2L, trendingCandles(100, 120, 2, 1_000_000_000d));
        history.put(3L, flatCandles(100, 100d, 1_000_000_000d));
        history.put(4L, flatCandles(100, 100d, 1_000_000_000d));

        List<Symbol> result = evaluator.apply(
                candidates,
                universe,
                history,
                new StrategyRiskFilterEvaluator.RegimeRuleConfigs(null, null, null, null, null, null, 60, 5.0d)
        );

        assertEquals(List.of(strongA), result);
    }

    @Test
    void passesWhenMa20BreadthThresholdIsSatisfied() {
        Symbol a = symbol(1L, "AAA", "IT", "반도체");
        Symbol b = symbol(2L, "BBB", "금융", "은행");
        Symbol c = symbol(3L, "CCC", "제조", "기계");
        List<Symbol> universe = List.of(a, b, c);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, trendingCandles(30, 100, 2, 1_000_000_000d));
        history.put(2L, trendingCandles(30, 120, 2, 1_000_000_000d));
        history.put(3L, trendingCandles(30, 300, -2, 1_000_000_000d));

        List<Symbol> result = evaluator.apply(
                universe,
                universe,
                history,
                new StrategyRiskFilterEvaluator.RegimeRuleConfigs(null, 0.60d, null, null, null, null, null, null)
        );

        assertEquals(universe, result);
    }

    private Symbol symbol(Long id, String code, String sectorMajor, String sector) {
        Symbol symbol = BeanUtils.instantiateClass(Symbol.class);
        ReflectionTestUtils.setField(symbol, "id", id);
        ReflectionTestUtils.setField(symbol, "code", code);
        ReflectionTestUtils.setField(symbol, "name", code);
        ReflectionTestUtils.setField(symbol, "market", Market.KOSPI);
        ReflectionTestUtils.setField(symbol, "type", "COMMON");
        ReflectionTestUtils.setField(symbol, "sectorMajor", sectorMajor);
        ReflectionTestUtils.setField(symbol, "sector", sector);
        ReflectionTestUtils.setField(symbol, "isActive", true);
        return symbol;
    }

    private List<Candle> trendingCandles(int count, double startClose, double step, double tradeValue) {
        return java.util.stream.IntStream.range(0, count)
                .mapToObj(index -> candle(index, startClose + step * index, tradeValue))
                .toList();
    }

    private List<Candle> flatCandles(int count, double close, double tradeValue) {
        return java.util.stream.IntStream.range(0, count)
                .mapToObj(index -> candle(index, close, tradeValue))
                .toList();
    }

    private List<Candle> breakoutHighCandles(int count, double close) {
        List<Candle> candles = new java.util.ArrayList<>(flatCandles(count, close, 1_000_000_000d));
        candles.set(candles.size() - 1, candle(candles.size() - 1, close + 10, 1_000_000_000d));
        return candles;
    }

    private List<Candle> breakoutLowCandles(int count, double close) {
        List<Candle> candles = new java.util.ArrayList<>(flatCandles(count, close, 1_000_000_000d));
        candles.set(candles.size() - 1, candle(candles.size() - 1, close - 10, 1_000_000_000d));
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
