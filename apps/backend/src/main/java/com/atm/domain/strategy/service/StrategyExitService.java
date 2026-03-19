package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.NavigableMap;

@Component
public class StrategyExitService {

    private final StrategyExitRuleConfigResolver strategyExitRuleConfigResolver;
    private final StrategyExitRuleEvaluator strategyExitRuleEvaluator;

    public StrategyExitService(
            StrategyExitRuleConfigResolver strategyExitRuleConfigResolver,
            StrategyExitRuleEvaluator strategyExitRuleEvaluator
    ) {
        this.strategyExitRuleConfigResolver = strategyExitRuleConfigResolver;
        this.strategyExitRuleEvaluator = strategyExitRuleEvaluator;
    }

    public StrategyExitRuleEvaluator.ExitRuleConfigs resolveConfigs(StrategyDraft draft) {
        return strategyExitRuleConfigResolver.resolve(draft);
    }

    public StrategyExitRuleEvaluator.ExitTrigger evaluate(
            Long symbolId,
            StrategyExitRuleEvaluator.PositionState position,
            LocalDate asOfDate,
            StrategyExitRuleEvaluator.ExitRuleConfigs configs,
            NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles
    ) {
        return strategyExitRuleEvaluator.evaluate(symbolId, position, asOfDate, configs, candles);
    }

    public double resolveAtr(
            LocalDate asOfDate,
            int period,
            NavigableMap<LocalDate, StrategyExitRuleEvaluator.CandleSnapshot> candles
    ) {
        return strategyExitRuleEvaluator.resolveAtr(asOfDate, period, candles);
    }
}
