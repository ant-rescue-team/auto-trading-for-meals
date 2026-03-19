package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.entity.StrategyRuleParam;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.NavigableMap;
import java.util.TreeMap;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class StrategyExitServiceTest {

    private final StrategyExitService service = new StrategyExitService(
            new StrategyExitRuleConfigResolver(),
            new StrategyExitRuleEvaluator()
    );

    @Test
    void resolvesExitConfigsFromDraftRules() {
        StrategyDraft draft = draftWithRules(
                rule("exit", "exit-atr-stop", param(1, "multiplier", "2.2"), param(2, "period", "14"))
        );

        StrategyExitRuleEvaluator.ExitRuleConfigs configs = service.resolveConfigs(draft);

        assertNotNull(configs);
        assertNotNull(configs.atrStop());
        assertEquals(2.2d, configs.atrStop().multiplier());
        assertEquals(14, configs.atrStop().period());
    }

    @Test
    void evaluatesStopLossTrigger() {
        LocalDate start = LocalDate.of(2025, 3, 1);
        NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles = flatCandles(start, 14, 100.0, 101.0, 99.0);
        candles.put(start.plusDays(14), candle(96.0, 96.0, 94.0, 95.0));

        StrategyExitRuleEvaluator.ExitTrigger trigger = service.evaluate(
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

    private StrategyDraft draftWithRules(StrategyRule... rules) {
        StrategyDraft draft = StrategyDraft.builder().clientId("exit-service-test").build();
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
