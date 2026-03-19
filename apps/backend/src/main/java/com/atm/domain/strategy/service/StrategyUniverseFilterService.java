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
public class StrategyUniverseFilterService {

    private final StrategyEntryFilterConfigResolver strategyEntryFilterConfigResolver;
    private final StrategyEntryFilterEvaluator strategyEntryFilterEvaluator;

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap
    ) {
        StrategyEntryFilterEvaluator.EntryRuleConfigs configs = strategyEntryFilterConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return candidates;
        }
        return candidates.stream()
                .filter(symbol -> strategyEntryFilterEvaluator.passes(
                        symbol,
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                        configs
                ))
                .toList();
    }
}
