package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.entity.StrategyRuleParam;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class StrategyExitRuleConfigResolverTest {

    private final StrategyExitRuleConfigResolver resolver = new StrategyExitRuleConfigResolver();

    @Test
    void resolvesExitConfigsByParamOrderWhenParamKeysAreGeneric() {
        StrategyDraft draft = draftWithRules(
                rule("exit", "exit-atr-stop", param(1, "param1", "1.8"), param(2, "param2", "10")),
                rule("exit", "exit-trend-break", param(1, "param1", "30"), param(2, "param2", "3")),
                rule("exit", "exit-max-hold-days", param(1, "param1", "45")),
                rule("exit", "exit-breakout-failure", param(1, "param1", "7")),
                rule("exit", "exit-no-progress", param(1, "param1", "15"))
        );

        StrategyExitRuleEvaluator.ExitRuleConfigs configs = resolver.resolve(draft);

        assertNotNull(configs);
        assertNotNull(configs.atrStop());
        assertNotNull(configs.trendBreak());
        assertEquals(1.8d, configs.atrStop().multiplier(), 1e-9);
        assertEquals(10, configs.atrStop().period());
        assertEquals(30, configs.trendBreak().maPeriod());
        assertEquals(3, configs.trendBreak().consecutiveDays());
        assertEquals(45, configs.maxHoldDays());
        assertEquals(7, configs.breakoutFailureDays());
        assertEquals(15, configs.noProgressDays());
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
