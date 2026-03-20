package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.entity.StrategyRuleParam;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StrategySizingServiceTest {

    private final StrategySizingService service = new StrategySizingService(
            new StrategySizingConfigResolver(),
            new StrategySizingPolicyEvaluator()
    );

    @Test
    void resolvesSizingConfigsFromDraftRules() {
        StrategyDraft draft = draftWithRules(
                rule("sizing", "execution-max-weight", param(1, "maxWeight", "0.08")),
                rule("sizing", "execution-max-daily-buys", param(1, "maxNewEntriesPerRebalance", "2"))
        );

        StrategySizingConfigResolver.SizingConfigs configs = service.resolveConfigs(draft);

        assertNotNull(configs);
        assertEquals(0.08d, configs.maxWeight());
        assertEquals(2, configs.maxNewEntriesPerRebalance());
    }

    @Test
    void selectsCandidatesBySectorLimit() {
        var ranked = List.of(
                candidate(symbol(1L, "AAA", "IT", "반도체"), 100),
                candidate(symbol(2L, "AAB", "IT", "반도체"), 90),
                candidate(symbol(3L, "BBB", "금융", "은행"), 80)
        );

        List<StrategySelectionService.CandidateSelection> selected = service.selectBySectorLimit(ranked, 2, 1);

        assertEquals(List.of("AAA", "BBB"),
                selected.stream().map(item -> item.symbol().getCode()).toList());
    }

    @Test
    void capsAndOpenCheckAreApplied() {
        double byWeight = service.capByMaxWeight(10_000_000d, 50_000_000d, 0.08d);
        double byLiquidity = service.capByLiquidity(10_000_000d, 120_000_000d, 0.03d);
        boolean openAllowed = service.canOpenNewPosition(0, 1, 2);

        assertEquals(4_000_000d, byWeight, 1e-9);
        assertEquals(3_600_000d, byLiquidity, 1e-9);
        assertTrue(openAllowed);
    }

    private StrategySelectionService.CandidateSelection candidate(Symbol symbol, double score) {
        return new StrategySelectionService.CandidateSelection(symbol, score, null, 0.0d);
    }

    private StrategyDraft draftWithRules(StrategyRule... rules) {
        StrategyDraft draft = StrategyDraft.builder().clientId("sizing-service-test").build();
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
}
