package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.symbol.entity.Symbol;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class StrategyRegimeFilterService {

    private final StrategyRiskFilterConfigResolver strategyRiskFilterConfigResolver;
    private final StrategyRiskFilterEvaluator strategyRiskFilterEvaluator;

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> entryPassedSymbols,
            List<Symbol> universePassedSymbols,
            Map<Long, List<Candle>> candleHistoryMap
    ) {
        StrategyRiskFilterEvaluator.RegimeRuleConfigs configs = strategyRiskFilterConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return entryPassedSymbols;
        }
        return strategyRiskFilterEvaluator.apply(
                entryPassedSymbols,
                universePassedSymbols,
                candleHistoryMap,
                configs
        );
    }
}
