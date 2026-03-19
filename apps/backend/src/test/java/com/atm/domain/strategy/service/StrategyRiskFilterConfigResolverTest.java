package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.entity.StrategyRuleParam;
import com.atm.global.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class StrategyRiskFilterConfigResolverTest {

    private final StrategyRiskFilterConfigResolver resolver = new StrategyRiskFilterConfigResolver();

    @Test
    void throwsWhenLegacyBreadthPayloadUsesMaPeriodAsFirstParam() {
        StrategyDraft draft = draftWithRules(
                rule(
                        "regime",
                        "risk-market-breadth-ma20",
                        param(1, "param1", "20"),
                        param(2, "param2", "0.60")
                )
        );

        assertThrows(BusinessException.class, () -> resolver.resolve(draft));
    }

    @Test
    void resolvesMarketBreadthFromFirstParamWhenOnlyThresholdIsProvided() {
        StrategyDraft draft = draftWithRules(
                rule(
                        "regime",
                        "risk-market-breadth-ma60",
                        param(1, "param1", "0.55")
                )
        );

        StrategyRiskFilterEvaluator.RegimeRuleConfigs configs = resolver.resolve(draft);

        assertEquals(0.55d, configs.marketBreadthMa60Min(), 1e-9);
    }

    private StrategyDraft draftWithRules(StrategyRule... rules) {
        StrategyDraft draft = StrategyDraft.builder()
                .clientId("draft-test")
                .build();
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
}
