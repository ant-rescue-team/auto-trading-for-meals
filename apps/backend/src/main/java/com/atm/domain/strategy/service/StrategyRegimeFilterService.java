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
public class StrategyRegimeFilterService {

    private final StrategyRiskFilterConfigResolver strategyRiskFilterConfigResolver;
    private final StrategyRiskFilterEvaluator strategyRiskFilterEvaluator;

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> entryPassedSymbols,
            List<Symbol> universePassedSymbols,
            Map<Long, List<Candle>> candleHistoryMap
    ) {
        return apply(draft, entryPassedSymbols, universePassedSymbols, candleHistoryMap, null);
    }

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> entryPassedSymbols,
            List<Symbol> universePassedSymbols,
            Map<Long, List<Candle>> candleHistoryMap,
            LocalDate asOfDate
    ) {
        return apply(draft, entryPassedSymbols, universePassedSymbols, candleHistoryMap, asOfDate, false);
    }

    public List<Symbol> apply(
            StrategyDraft draft,
            List<Symbol> entryPassedSymbols,
            List<Symbol> universePassedSymbols,
            Map<Long, List<Candle>> candleHistoryMap,
            LocalDate asOfDate,
            boolean enableRuleLogging
    ) {
        StrategyRiskFilterEvaluator.RegimeRuleConfigs configs = strategyRiskFilterConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return entryPassedSymbols;
        }

        List<Symbol> filtered = entryPassedSymbols;

        if (configs.marketBreadthMa20Min() != null) {
            Double breadth = strategyRiskFilterEvaluator.marketBreadth(universePassedSymbols, candleHistoryMap, 20);
            boolean pass = breadth != null && breadth >= configs.marketBreadthMa20Min();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "risk-market-breadth-ma20", filtered.size(), pass ? filtered.size() : 0,
                        "value=" + breadth + ",min=" + configs.marketBreadthMa20Min());
            }
            if (!pass) {
                return List.of();
            }
        }

        if (configs.newHighNewLowRatioWindow() != null && configs.newHighNewLowRatioMin() != null) {
            Double ratio = strategyRiskFilterEvaluator.newHighNewLowRatio(
                    universePassedSymbols,
                    candleHistoryMap,
                    configs.newHighNewLowRatioWindow()
            );
            boolean pass = ratio != null && ratio >= configs.newHighNewLowRatioMin();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "risk-newhigh-newlow-ratio", filtered.size(), pass ? filtered.size() : 0,
                        "value=" + ratio + ",min=" + configs.newHighNewLowRatioMin()
                                + ",window=" + configs.newHighNewLowRatioWindow());
            }
            if (!pass) {
                return List.of();
            }
        }

        if (configs.marketBreadthMa60Min() != null) {
            Double breadth = strategyRiskFilterEvaluator.marketBreadth(universePassedSymbols, candleHistoryMap, 60);
            boolean pass = breadth != null && breadth >= configs.marketBreadthMa60Min();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "risk-market-breadth-ma60", filtered.size(), pass ? filtered.size() : 0,
                        "value=" + breadth + ",min=" + configs.marketBreadthMa60Min());
            }
            if (!pass) {
                return List.of();
            }
        }

        if (configs.sectorStrengthPeriod() != null && configs.sectorStrengthMin() != null) {
            int before = filtered.size();
            Map<String, Double> sectorStrengthMap = strategyRiskFilterEvaluator.buildSectorStrength(
                    universePassedSymbols,
                    candleHistoryMap,
                    configs.sectorStrengthPeriod()
            );
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double strength = sectorStrengthMap.get(sectorKey(symbol));
                        return strength != null && strength >= configs.sectorStrengthMin();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "risk-sector-strength", before, filtered.size(),
                        "period=" + configs.sectorStrengthPeriod() + ",min=" + configs.sectorStrengthMin());
            }
        }

        if (configs.sectorBreadthPeriod() != null && configs.sectorBreadthMin() != null) {
            int before = filtered.size();
            Map<String, Double> sectorBreadthMap = strategyRiskFilterEvaluator.buildSectorBreadth(
                    universePassedSymbols,
                    candleHistoryMap,
                    configs.sectorBreadthPeriod()
            );
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double breadth = sectorBreadthMap.get(sectorKey(symbol));
                        return breadth != null && breadth >= configs.sectorBreadthMin();
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "risk-sector-breadth", before, filtered.size(),
                        "period=" + configs.sectorBreadthPeriod() + ",min=" + configs.sectorBreadthMin());
            }
        }

        return filtered;
    }

    private String sectorKey(Symbol symbol) {
        if (symbol == null) {
            return "";
        }
        String major = symbol.getSectorMajor() == null ? "" : symbol.getSectorMajor().trim();
        String sector = symbol.getSector() == null ? "" : symbol.getSector().trim();
        return major + "::" + sector;
    }

    private void logRule(
            StrategyDraft draft,
            LocalDate asOfDate,
            String ruleCode,
            int before,
            int after,
            String detail
    ) {
        log.info("[StrategySelection][REGIME] strategyId={} asOfDate={} rule={} before={} after={} blocked={} detail={}",
                draft != null ? draft.getId() : null,
                asOfDate,
                ruleCode,
                before,
                after,
                Math.max(before - after, 0),
                detail);
    }
}
