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
public class StrategyEntryFilterService {

    private final StrategyEntryConditionConfigResolver strategyEntryConditionConfigResolver;
    private final StrategyEntryConditionEvaluator strategyEntryConditionEvaluator;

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
        StrategyEntryConditionEvaluator.EntryConditionConfigs configs = strategyEntryConditionConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return candidates;
        }

        List<Symbol> filtered = candidates;

        if (configs.priceOverMaPeriod() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
                        Double latest = strategyEntryConditionEvaluator.latestAdjClose(history);
                        Double ma = strategyEntryConditionEvaluator.movingAverage(history, configs.priceOverMaPeriod());
                        return latest != null && ma != null && latest > ma;
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "ranking-price-over-ma", before, filtered.size(),
                        "period=" + configs.priceOverMaPeriod());
            }
        }

        if (configs.maBullishShortPeriod() != null && configs.maBullishLongPeriod() != null) {
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
                        Double shortMa = strategyEntryConditionEvaluator.movingAverage(history, configs.maBullishShortPeriod());
                        Double longMa = strategyEntryConditionEvaluator.movingAverage(history, configs.maBullishLongPeriod());
                        return shortMa != null && longMa != null && shortMa > longMa;
                    })
                    .toList();
            if (enableRuleLogging) {
                logRule(draft, asOfDate, "ranking-ma-bullish", before, filtered.size(),
                        "short=" + configs.maBullishShortPeriod() + ",long=" + configs.maBullishLongPeriod());
            }
        }

        if (configs.momentumScoreMin() != null) {
            if (enableRuleLogging) {
                logScoreOnlyRule(
                        draft,
                        asOfDate,
                        "ranking-momentum-score-min",
                        "minScore=" + configs.momentumScoreMin()
                );
            }
        }

        if (configs.newHighProximityWindow() != null && configs.newHighProximityMin() != null) {
            if (enableRuleLogging) {
                logScoreOnlyRule(
                        draft,
                        asOfDate,
                        "ranking-new-high-proximity",
                        "window=" + configs.newHighProximityWindow() + ",min=" + configs.newHighProximityMin()
                );
            }
        }

        if (configs.breakoutConfirmationWindow() != null) {
            if (enableRuleLogging) {
                logScoreOnlyRule(
                        draft,
                        asOfDate,
                        "ranking-breakout-confirmation",
                        "window=" + configs.breakoutConfirmationWindow()
                );
            }
        }

        if (configs.relativeTradeValuePeriod() != null && configs.relativeTradeValueMin() != null) {
            if (enableRuleLogging) {
                logScoreOnlyRule(
                        draft,
                        asOfDate,
                        "ranking-relative-trade-value",
                        "period=" + configs.relativeTradeValuePeriod() + ",min=" + configs.relativeTradeValueMin()
                );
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
        log.info("[StrategySelection][ENTRY] strategyId={} asOfDate={} rule={} before={} after={} blocked={} detail={}",
                draft != null ? draft.getId() : null,
                asOfDate,
                ruleCode,
                before,
                after,
                Math.max(before - after, 0),
                detail);
    }

    private void logScoreOnlyRule(
            StrategyDraft draft,
            LocalDate asOfDate,
            String ruleCode,
            String detail
    ) {
        log.info("[StrategySelection][ENTRY] strategyId={} asOfDate={} rule={} mode=score_only detail={}",
                draft != null ? draft.getId() : null,
                asOfDate,
                ruleCode,
                detail);
    }
}
