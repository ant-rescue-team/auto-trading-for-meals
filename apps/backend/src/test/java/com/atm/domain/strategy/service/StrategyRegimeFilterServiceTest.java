package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.entity.StrategyRuleParam;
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

class StrategyRegimeFilterServiceTest {

    private final StrategyRegimeFilterService service = new StrategyRegimeFilterService(
            new StrategyRiskFilterConfigResolver(),
            new StrategyRiskFilterEvaluator()
    );

    @Test
    void filtersOutEntryPassedCandidatesWhenRegimeGateFails() {
        StrategyDraft draft = draftWithRules(
                rule("regime", "risk-market-breadth-ma60", param(1, "threshold", "0.60"))
        );

        Symbol a = symbol(1L, "AAA", "IT", "반도체");
        Symbol b = symbol(2L, "BBB", "금융", "은행");
        List<Symbol> universe = List.of(a, b);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, trendingCandles(80, 100, 2, 1_000_000_000d));
        history.put(2L, trendingCandles(80, 300, -2, 1_000_000_000d));

        List<Symbol> result = service.apply(draft, universe, universe, history);

        assertTrue(result.isEmpty());
    }

    @Test
    void returnsEntryPassedCandidatesWhenNoRegimeRuleConfigured() {
        StrategyDraft draft = StrategyDraft.builder().clientId("regime-empty").build();
        ReflectionTestUtils.setField(draft, "rules", List.of());

        Symbol a = symbol(1L, "AAA", "IT", "반도체");
        Symbol b = symbol(2L, "BBB", "금융", "은행");
        List<Symbol> entryPassed = List.of(a, b);

        List<Symbol> result = service.apply(draft, entryPassed, entryPassed, Map.of());

        assertEquals(entryPassed, result);
    }

    private StrategyDraft draftWithRules(StrategyRule... rules) {
        StrategyDraft draft = StrategyDraft.builder().clientId("regime-filter-service-test").build();
        ReflectionTestUtils.setField(draft, "rules", List.of(rules));
        return draft;
    }

    private StrategyRule rule(String section, String templateCode, StrategyRuleParam... params) {
        StrategyRule rule = new StrategyRule(
                StrategyDraft.builder().clientId("inner").build(),
                section,
                1,
                templateCode,
                templateCode,
                true
        );
        for (StrategyRuleParam param : params) {
            rule.addParam(param);
        }
        return rule;
    }

    private StrategyRuleParam param(int order, String key, String value) {
        return new StrategyRuleParam(null, order, key, "number", value, null);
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
                .mapToObj(index -> Candle.builder()
                        .symbolId(1L)
                        .timeframe(CandleTimeframe.D)
                        .ts(Instant.parse("2025-03-01T00:00:00Z").plusSeconds(86_400L * index))
                        .open(startClose + step * index)
                        .high(startClose + step * index + 1)
                        .low(startClose + step * index - 1)
                        .close(startClose + step * index)
                        .adjClose(startClose + step * index)
                        .tradeValue(tradeValue)
                        .build())
                .toList();
    }
}
