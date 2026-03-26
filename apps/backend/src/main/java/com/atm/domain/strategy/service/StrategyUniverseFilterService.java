package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.symbol.entity.Symbol;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class StrategyUniverseFilterService {

    private final StrategyEntryFilterConfigResolver strategyEntryFilterConfigResolver;
    private final StrategyEntryFilterEvaluator strategyEntryFilterEvaluator;
    private final StrategySymbolFeatureCacheService strategySymbolFeatureCacheService;

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap
    ) {
        return apply(draft, candidates, candleHistoryMap, null);
    }

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap,
            LocalDate asOfDate
    ) {
        return apply(draft, candidates, candleHistoryMap, asOfDate, false);
    }

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap,
            LocalDate asOfDate,
            boolean enableRuleLogging
    ) {
        StrategyEntryFilterEvaluator.EntryRuleConfigs configs = strategyEntryFilterConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return candidates;
        }

        List<Symbol> filtered = candidates;
        StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot = resolveFeatureSnapshot(
                candidates,
                asOfDate,
                configs,
                candleHistoryMap
        );

        if (configs.medianTradeValueDays() != null && configs.medianTradeValueMin() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double median = featureSnapshot.medianTradeValuePositive(
                                symbol.getId(),
                                configs.medianTradeValueDays()
                        );
                        if (median == null) {
                            median = strategyEntryFilterEvaluator.medianTradeValue(
                                    candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                                    configs.medianTradeValueDays()
                            );
                        }
                        return median != null && median >= configs.medianTradeValueMin();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "entry-median-trade-value-min", before, filtered.size(),
                        "days=" + configs.medianTradeValueDays() + ",min=" + configs.medianTradeValueMin());
            }
        }

        if (configs.recentMinTradeValueDays() != null && configs.recentMinTradeValueMin() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double recentMin = featureSnapshot.recentMinTradeValuePositive(
                                symbol.getId(),
                                configs.recentMinTradeValueDays()
                        );
                        if (recentMin == null) {
                            recentMin = strategyEntryFilterEvaluator.recentMinTradeValue(
                                    candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                                    configs.recentMinTradeValueDays()
                            );
                        }
                        return recentMin != null && recentMin >= configs.recentMinTradeValueMin();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "entry-recent-min-trade-value", before, filtered.size(),
                        "days=" + configs.recentMinTradeValueDays() + ",min=" + configs.recentMinTradeValueMin());
            }
        }

        if (configs.minPrice() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double latest = featureSnapshot.closePrice(symbol.getId());
                        if (latest == null) {
                            latest = strategyEntryFilterEvaluator.latestAdjClose(
                                    candleHistoryMap.getOrDefault(symbol.getId(), List.of())
                            );
                        }
                        return latest != null && latest >= configs.minPrice();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "entry-min-price", before, filtered.size(),
                        "minPrice=" + configs.minPrice());
            }
        }

        if (configs.listedDaysMin() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Integer listedDays = featureSnapshot.listedDays(symbol.getId());
                        if (listedDays != null) {
                            return listedDays >= configs.listedDaysMin();
                        }
                        return candleHistoryMap.getOrDefault(symbol.getId(), List.of()).size() >= configs.listedDaysMin();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "entry-listed-days-min", before, filtered.size(),
                        "listedDaysMin=" + configs.listedDaysMin());
            }
        }

        return filtered;
    }

    private StrategySymbolFeatureCacheService.FeatureSnapshot resolveFeatureSnapshot(
            List<Symbol> candidates,
            LocalDate asOfDate,
            StrategyEntryFilterEvaluator.EntryRuleConfigs configs,
            Map<Long, List<Candle>> candleHistoryMap
    ) {
        if (asOfDate == null || candidates == null || candidates.isEmpty()) {
            return StrategySymbolFeatureCacheService.FeatureSnapshot.empty();
        }
        Set<Integer> windows = new LinkedHashSet<>();
        if (configs != null && configs.medianTradeValueDays() != null) {
            windows.add(configs.medianTradeValueDays());
        }
        if (configs != null && configs.recentMinTradeValueDays() != null) {
            windows.add(configs.recentMinTradeValueDays());
        }
        return strategySymbolFeatureCacheService.getOrCompute(candidates, asOfDate, windows, candleHistoryMap);
    }

    private void logRule(
            StrategyDraft draft,
            LocalDate asOfDate,
            String ruleCode,
            int before,
            int after,
            String detail
    ) {
        log.info("[StrategySelection][UNIVERSE] strategyId={} asOfDate={} rule={} before={} after={} blocked={} detail={}",
                draft != null ? draft.getId() : null,
                asOfDate,
                ruleCode,
                before,
                after,
                Math.max(before - after, 0),
                detail);
    }
}
