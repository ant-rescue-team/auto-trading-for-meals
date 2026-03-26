package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.strategy.dto.request.StrategyFilterDiagnosticsRequest;
import com.atm.domain.strategy.dto.response.StrategyFilterDiagnosticsResponse;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StrategyFilterDiagnosticsService {

    private static final int LOOKBACK_DAYS = 500;

    private final StrategyDraftRepository strategyDraftRepository;
    private final CandleRepository candleRepository;
    private final StrategySelectionService strategySelectionService;
    private final StrategyEntryFilterConfigResolver strategyEntryFilterConfigResolver;
    private final StrategyEntryFilterEvaluator strategyEntryFilterEvaluator;
    private final StrategyEntryConditionConfigResolver strategyEntryConditionConfigResolver;
    private final StrategyEntryConditionEvaluator strategyEntryConditionEvaluator;
    private final StrategyRiskFilterConfigResolver strategyRiskFilterConfigResolver;
    private final StrategyRiskFilterEvaluator strategyRiskFilterEvaluator;
    private final StrategySymbolFeatureCacheService strategySymbolFeatureCacheService;

    public StrategyFilterDiagnosticsResponse diagnose(Long userId, StrategyFilterDiagnosticsRequest request) {
        long totalStart = System.nanoTime();
        StrategyDraft draft = resolveDraft(userId, request.getStrategyId());
        LocalDate asOfDate = request.getAsOfDate();
        if (asOfDate.isAfter(LocalDate.now())) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_WORKSPACE_PAYLOAD,
                    "진단 기준일은 오늘 이후일 수 없습니다."
            );
        }

        List<Symbol> scopedCandidates = strategySelectionService.listCandidateSymbols(draft);
        long candleLoadStart = System.nanoTime();
        Map<Long, List<Candle>> candleHistoryMap = loadCandleHistory(scopedCandidates, asOfDate);
        long candleLoadMs = elapsedMs(candleLoadStart);

        List<StrategyFilterDiagnosticsResponse.RuleStep> steps = new ArrayList<>();
        List<Symbol> universePassed = applyUniverseRules(draft, asOfDate, scopedCandidates, candleHistoryMap, steps);
        List<Symbol> entryPassed = applyEntryRules(draft, universePassed, candleHistoryMap, steps);
        List<Symbol> regimePassed = applyRegimeRules(draft, entryPassed, universePassed, candleHistoryMap, steps);

        return StrategyFilterDiagnosticsResponse.builder()
                .strategyId(draft.getId())
                .strategyName(draft.getName())
                .asOfDate(asOfDate)
                .scopedCandidates(scopedCandidates.size())
                .universePassed(universePassed.size())
                .entryPassed(entryPassed.size())
                .regimePassed(regimePassed.size())
                .candleLoadMs(candleLoadMs)
                .totalElapsedMs(elapsedMs(totalStart))
                .steps(steps)
                .build();
    }

    private StrategyDraft resolveDraft(Long userId, Long strategyId) {
        if (strategyId == null) {
            throw new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND);
        }
        if (userId == null) {
            return strategyDraftRepository.findById(strategyId)
                    .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));
        }
        return strategyDraftRepository.findByUserIdAndId(userId, strategyId)
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));
    }

    private Map<Long, List<Candle>> loadCandleHistory(List<Symbol> symbols, LocalDate asOfDate) {
        if (symbols == null || symbols.isEmpty()) {
            return Map.of();
        }
        List<Long> symbolIds = symbols.stream()
                .map(Symbol::getId)
                .filter(Objects::nonNull)
                .toList();
        if (symbolIds.isEmpty()) {
            return Map.of();
        }
        Instant from = asOfDate.minusDays(LOOKBACK_DAYS).atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant to = asOfDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        return candleRepository.findBySymbolIdInAndTimeframeAndTsBetweenOrderBySymbolIdAscTsAsc(
                        symbolIds,
                        CandleTimeframe.D,
                        from,
                        to
                ).stream()
                .collect(Collectors.groupingBy(Candle::getSymbolId, LinkedHashMap::new, Collectors.toList()));
    }

    private List<Symbol> applyUniverseRules(
            StrategyDraft draft,
            LocalDate asOfDate,
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap,
            List<StrategyFilterDiagnosticsResponse.RuleStep> steps
    ) {
        StrategyEntryFilterEvaluator.EntryRuleConfigs configs = strategyEntryFilterConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return candidates;
        }

        Set<Integer> windows = new LinkedHashSet<>();
        if (configs.medianTradeValueDays() != null) {
            windows.add(configs.medianTradeValueDays());
        }
        if (configs.recentMinTradeValueDays() != null) {
            windows.add(configs.recentMinTradeValueDays());
        }

        long cacheStart = System.nanoTime();
        StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot = strategySymbolFeatureCacheService.getOrCompute(
                candidates,
                asOfDate,
                windows,
                candleHistoryMap
        );
        steps.add(step(
                "universe",
                "feature-cache-upsert",
                "CACHE",
                candidates.size(),
                candidates.size(),
                elapsedMs(cacheStart),
                "windows=" + windows
        ));

        List<Symbol> filtered = candidates;
        if (configs.listedDaysMin() != null) {
            long start = System.nanoTime();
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
            steps.add(step("universe", "entry-listed-days-min", "FILTER", before, filtered.size(), elapsedMs(start),
                    "listedDaysMin=" + configs.listedDaysMin()));
        }

        if (configs.minPrice() != null) {
            long start = System.nanoTime();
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
            steps.add(step("universe", "entry-min-price", "FILTER", before, filtered.size(), elapsedMs(start),
                    "minPrice=" + configs.minPrice()));
        }

        if (configs.medianTradeValueDays() != null && configs.medianTradeValueMin() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double median = featureSnapshot.medianTradeValuePositive(symbol.getId(), configs.medianTradeValueDays());
                        if (median == null) {
                            median = strategyEntryFilterEvaluator.medianTradeValue(
                                    candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                                    configs.medianTradeValueDays()
                            );
                        }
                        return median != null && median >= configs.medianTradeValueMin();
                    })
                    .toList();
            steps.add(step("universe", "entry-median-trade-value-min", "FILTER", before, filtered.size(), elapsedMs(start),
                    "days=" + configs.medianTradeValueDays() + ",min=" + configs.medianTradeValueMin()));
        }

        if (configs.recentMinTradeValueDays() != null && configs.recentMinTradeValueMin() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        Double recentMin = featureSnapshot.recentMinTradeValuePositive(symbol.getId(), configs.recentMinTradeValueDays());
                        if (recentMin == null) {
                            recentMin = strategyEntryFilterEvaluator.recentMinTradeValue(
                                    candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                                    configs.recentMinTradeValueDays()
                            );
                        }
                        return recentMin != null && recentMin >= configs.recentMinTradeValueMin();
                    })
                    .toList();
            steps.add(step("universe", "entry-recent-min-trade-value", "FILTER", before, filtered.size(), elapsedMs(start),
                    "days=" + configs.recentMinTradeValueDays() + ",min=" + configs.recentMinTradeValueMin()));
        }

        return filtered;
    }

    private List<Symbol> applyEntryRules(
            StrategyDraft draft,
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap,
            List<StrategyFilterDiagnosticsResponse.RuleStep> steps
    ) {
        StrategyEntryConditionEvaluator.EntryConditionConfigs configs = strategyEntryConditionConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return candidates;
        }

        List<Symbol> filtered = candidates;
        if (configs.priceOverMaPeriod() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
                        Double latest = strategyEntryConditionEvaluator.latestAdjClose(history);
                        Double ma = strategyEntryConditionEvaluator.movingAverage(history, configs.priceOverMaPeriod());
                        return latest != null && ma != null && latest > ma;
                    })
                    .toList();
            steps.add(step("entry", "ranking-price-over-ma", "FILTER", before, filtered.size(), elapsedMs(start),
                    "period=" + configs.priceOverMaPeriod()));
        }

        if (configs.maBullishShortPeriod() != null && configs.maBullishLongPeriod() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            filtered = filtered.stream()
                    .filter(symbol -> {
                        List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
                        Double shortMa = strategyEntryConditionEvaluator.movingAverage(history, configs.maBullishShortPeriod());
                        Double longMa = strategyEntryConditionEvaluator.movingAverage(history, configs.maBullishLongPeriod());
                        return shortMa != null && longMa != null && shortMa > longMa;
                    })
                    .toList();
            steps.add(step("entry", "ranking-ma-bullish", "FILTER", before, filtered.size(), elapsedMs(start),
                    "short=" + configs.maBullishShortPeriod() + ",long=" + configs.maBullishLongPeriod()));
        }

        if (configs.momentumScoreMin() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            int passCount = 0;
            for (Symbol symbol : filtered) {
                Double score = strategyEntryConditionEvaluator.momentumScore(
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of())
                );
                if (score != null && score >= configs.momentumScoreMin()) {
                    passCount++;
                }
            }
            steps.add(step(
                    "entry",
                    "ranking-momentum-score-min",
                    "SCORE_ONLY",
                    before,
                    before,
                    elapsedMs(start),
                    "min=" + configs.momentumScoreMin() + ",passCandidates=" + passCount
            ));
        }

        if (configs.newHighProximityWindow() != null && configs.newHighProximityMin() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            int passCount = 0;
            for (Symbol symbol : filtered) {
                Double proximity = strategyEntryConditionEvaluator.newHighProximity(
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                        configs.newHighProximityWindow()
                );
                if (proximity != null && proximity >= configs.newHighProximityMin()) {
                    passCount++;
                }
            }
            steps.add(step(
                    "entry",
                    "ranking-new-high-proximity",
                    "SCORE_ONLY",
                    before,
                    before,
                    elapsedMs(start),
                    "window=" + configs.newHighProximityWindow() + ",min=" + configs.newHighProximityMin() + ",passCandidates=" + passCount
            ));
        }

        if (configs.breakoutConfirmationWindow() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            int passCount = 0;
            for (Symbol symbol : filtered) {
                Boolean breakout = strategyEntryConditionEvaluator.breakoutConfirmation(
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                        configs.breakoutConfirmationWindow()
                );
                if (Boolean.TRUE.equals(breakout)) {
                    passCount++;
                }
            }
            steps.add(step(
                    "entry",
                    "ranking-breakout-confirmation",
                    "SCORE_ONLY",
                    before,
                    before,
                    elapsedMs(start),
                    "window=" + configs.breakoutConfirmationWindow() + ",passCandidates=" + passCount
            ));
        }

        if (configs.relativeTradeValuePeriod() != null && configs.relativeTradeValueMin() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            int passCount = 0;
            for (Symbol symbol : filtered) {
                Double relativeValue = strategyEntryConditionEvaluator.relativeTradeValue(
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                        configs.relativeTradeValuePeriod()
                );
                if (relativeValue != null && relativeValue >= configs.relativeTradeValueMin()) {
                    passCount++;
                }
            }
            steps.add(step(
                    "entry",
                    "ranking-relative-trade-value",
                    "SCORE_ONLY",
                    before,
                    before,
                    elapsedMs(start),
                    "period=" + configs.relativeTradeValuePeriod() + ",min=" + configs.relativeTradeValueMin() + ",passCandidates=" + passCount
            ));
        }

        return filtered;
    }

    private List<Symbol> applyRegimeRules(
            StrategyDraft draft,
            List<Symbol> entryPassedSymbols,
            List<Symbol> universePassedSymbols,
            Map<Long, List<Candle>> candleHistoryMap,
            List<StrategyFilterDiagnosticsResponse.RuleStep> steps
    ) {
        StrategyRiskFilterEvaluator.RegimeRuleConfigs configs = strategyRiskFilterConfigResolver.resolve(draft);
        if (configs == null || configs.isEmpty()) {
            return entryPassedSymbols;
        }

        List<Symbol> filtered = entryPassedSymbols;

        if (configs.marketBreadthMa60Min() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            Double breadth = strategyRiskFilterEvaluator.marketBreadth(universePassedSymbols, candleHistoryMap, 60);
            boolean pass = breadth != null && breadth >= configs.marketBreadthMa60Min();
            filtered = pass ? filtered : List.of();
            steps.add(step("regime", "risk-market-breadth-ma60", "GATE", before, filtered.size(), elapsedMs(start),
                    "value=" + breadth + ",min=" + configs.marketBreadthMa60Min()));
            if (!pass) {
                return filtered;
            }
        }

        if (configs.marketBreadthMa20Min() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            Double breadth = strategyRiskFilterEvaluator.marketBreadth(universePassedSymbols, candleHistoryMap, 20);
            boolean pass = breadth != null && breadth >= configs.marketBreadthMa20Min();
            filtered = pass ? filtered : List.of();
            steps.add(step("regime", "risk-market-breadth-ma20", "GATE", before, filtered.size(), elapsedMs(start),
                    "value=" + breadth + ",min=" + configs.marketBreadthMa20Min()));
            if (!pass) {
                return filtered;
            }
        }

        if (configs.newHighNewLowRatioWindow() != null && configs.newHighNewLowRatioMin() != null) {
            long start = System.nanoTime();
            int before = filtered.size();
            Double ratio = strategyRiskFilterEvaluator.newHighNewLowRatio(
                    universePassedSymbols,
                    candleHistoryMap,
                    configs.newHighNewLowRatioWindow()
            );
            boolean pass = ratio != null && ratio >= configs.newHighNewLowRatioMin();
            filtered = pass ? filtered : List.of();
            steps.add(step("regime", "risk-newhigh-newlow-ratio", "GATE", before, filtered.size(), elapsedMs(start),
                    "value=" + ratio + ",min=" + configs.newHighNewLowRatioMin() + ",window=" + configs.newHighNewLowRatioWindow()));
            if (!pass) {
                return filtered;
            }
        }

        if (configs.sectorBreadthPeriod() != null && configs.sectorBreadthMin() != null) {
            long start = System.nanoTime();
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
            steps.add(step("regime", "risk-sector-breadth", "FILTER", before, filtered.size(), elapsedMs(start),
                    "period=" + configs.sectorBreadthPeriod() + ",min=" + configs.sectorBreadthMin()));
        }

        if (configs.sectorStrengthPeriod() != null && configs.sectorStrengthMin() != null) {
            long start = System.nanoTime();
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
            steps.add(step("regime", "risk-sector-strength", "FILTER", before, filtered.size(), elapsedMs(start),
                    "period=" + configs.sectorStrengthPeriod() + ",min=" + configs.sectorStrengthMin()));
        }

        return filtered;
    }

    private StrategyFilterDiagnosticsResponse.RuleStep step(
            String section,
            String ruleCode,
            String mode,
            int before,
            int after,
            long elapsedMs,
            String detail
    ) {
        int blocked = Math.max(before - after, 0);
        double blockedRate = before > 0 ? ((double) blocked / before) : 0.0;
        return StrategyFilterDiagnosticsResponse.RuleStep.builder()
                .section(section)
                .ruleCode(ruleCode)
                .mode(mode)
                .beforeCount(before)
                .afterCount(after)
                .blockedCount(blocked)
                .blockedRate(blockedRate)
                .elapsedMs(elapsedMs)
                .detail(detail)
                .build();
    }

    private String sectorKey(Symbol symbol) {
        if (symbol == null) {
            return "";
        }
        String major = symbol.getSectorMajor() == null ? "" : symbol.getSectorMajor().trim();
        String sector = symbol.getSector() == null ? "" : symbol.getSector().trim();
        return major + "::" + sector;
    }

    private long elapsedMs(long startNanoTime) {
        return (System.nanoTime() - startNanoTime) / 1_000_000L;
    }
}
