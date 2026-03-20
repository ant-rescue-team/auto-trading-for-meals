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

class StrategyEntryFilterServiceTest {

    private final StrategyEntryFilterService service = new StrategyEntryFilterService(
            new StrategyEntryConditionConfigResolver(),
            new StrategyEntryConditionEvaluator()
    );

    @Test
    void filtersCandidatesByEntryRules() {
        StrategyDraft draft = draftWithRules(
                rule("entry", "ranking-price-over-ma", param(1, "period", "60"))
        );

        Symbol pass = symbol(1L, "AAA", "IT", "반도체");
        Symbol fail = symbol(2L, "BBB", "금융", "은행");
        List<Symbol> candidates = List.of(pass, fail);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, trendingCandles(80, 100, 2, 1_000_000_000d));
        history.put(2L, trendingCandles(80, 200, -2, 1_000_000_000d));

        List<Symbol> result = service.apply(draft, candidates, history);

        assertEquals(List.of(pass), result);
    }

    @Test
    void keepsCandidatesWhenStrengthAndTriggerRulesAreScoreOnly() {
        StrategyDraft draft = draftWithRules(
                rule("entry", "ranking-momentum-score-min", param(1, "minScore", "70")),
                rule("entry", "ranking-new-high-proximity", param(1, "window", "252"), param(2, "minRatio", "0.97")),
                rule("entry", "ranking-relative-trade-value", param(1, "period", "20"), param(2, "minRatio", "1.5"))
        );

        Symbol first = symbol(1L, "AAA", "IT", "반도체");
        Symbol second = symbol(2L, "BBB", "금융", "은행");
        List<Symbol> candidates = List.of(first, second);

        Map<Long, List<Candle>> history = new LinkedHashMap<>();
        history.put(1L, trendingCandles(120, 100, 1, 1_000_000_000d));
        history.put(2L, trendingCandles(120, 80, 0.2, 200_000_000d));

        List<Symbol> result = service.apply(draft, candidates, history);

        assertEquals(candidates, result);
    }

    private StrategyDraft draftWithRules(StrategyRule... rules) {
        StrategyDraft draft = StrategyDraft.builder().clientId("entry-filter-service-test").build();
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
