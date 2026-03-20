package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.entity.StrategyRuleParam;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class StrategySizingConfigResolverTest {

    private final StrategySizingConfigResolver resolver = new StrategySizingConfigResolver();

    @Test
    void resolvesAllSizingConfigsByParamOrder() {
        StrategyDraft draft = draftWithRules(
                rule("sizing", "execution-risk-per-trade", param(1, "param1", "0.004")),
                rule("sizing", "execution-max-weight", param(1, "param1", "0.08")),
                rule("sizing", "execution-max-daily-buys", param(1, "param1", "2")),
                rule("sizing", "execution-position-vs-liquidity", param(1, "param1", "20"), param(2, "param2", "0.03")),
                rule("sizing", "execution-sector-max-holdings", param(1, "param1", "2"))
        );

        StrategySizingConfigResolver.SizingConfigs configs = resolver.resolve(draft);

        assertEquals(0.004d, configs.riskPerTradeRatio(), 1e-9);
        assertEquals(0.08d, configs.maxWeight(), 1e-9);
        assertEquals(2, configs.maxNewEntriesPerRebalance());
        assertEquals(20, configs.liquidityLookbackDays());
        assertEquals(0.03d, configs.liquidityMaxRatio(), 1e-9);
        assertEquals(2, configs.sectorMaxHoldings());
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
