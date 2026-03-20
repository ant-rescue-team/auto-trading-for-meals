package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.symbol.entity.Symbol;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class StrategyUniverseFilterService {

    private final StrategyEntryFilterConfigResolver strategyEntryFilterConfigResolver;
    private final StrategyEntryFilterEvaluator strategyEntryFilterEvaluator;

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

        if (configs.listedDaysMin() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> candleHistoryMap.getOrDefault(symbol.getId(), List.of()).size() >= configs.listedDaysMin())
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "entry-listed-days-min", before, filtered.size(),
                        "listedDaysMin=" + configs.listedDaysMin());
            }
        }

        if (configs.minPrice() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double latest = strategyEntryFilterEvaluator.latestAdjClose(
                                candleHistoryMap.getOrDefault(symbol.getId(), List.of())
                        );
                        return latest != null && latest >= configs.minPrice();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "entry-min-price", before, filtered.size(),
                        "minPrice=" + configs.minPrice());
            }
        }

        if (configs.medianTradeValueDays() != null && configs.medianTradeValueMin() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double median = strategyEntryFilterEvaluator.medianTradeValue(
                                candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                                configs.medianTradeValueDays()
                        );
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
                        Double recentMin = strategyEntryFilterEvaluator.recentMinTradeValue(
                                candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                                configs.recentMinTradeValueDays()
                        );
                        return recentMin != null && recentMin >= configs.recentMinTradeValueMin();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "entry-recent-min-trade-value", before, filtered.size(),
                        "days=" + configs.recentMinTradeValueDays() + ",min=" + configs.recentMinTradeValueMin());
            }
        }

        return filtered;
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
