package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.strategy.dto.request.StrategyFilterDiagnosticsRequest;
import com.atm.domain.strategy.dto.response.StrategyFilterDiagnosticsResponse;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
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

    private static final int MEDIAN_TRADE_DAYS = 20;
    private static final double MEDIAN_TRADE_MIN = 1_000_000_000.0;
    private static final int RECENT_MIN_TRADE_DAYS = 5;
    private static final double RECENT_MIN_TRADE_MIN = 500_000_000.0;
    private static final int LISTED_DAYS_MIN = 252;
    private static final double MIN_PRICE = 3_000.0;

    private static final int PRICE_OVER_MA_PERIOD = 60;
    private static final int MA_BULLISH_SHORT = 20;
    private static final int MA_BULLISH_LONG = 60;
    private static final double MOMENTUM_SCORE_MIN = 60.0;
    private static final int NEW_HIGH_PROXIMITY_WINDOW = 120;
    private static final double NEW_HIGH_PROXIMITY_MIN = 0.95;
    private static final int BREAKOUT_WINDOW = 60;
    private static final int RELATIVE_TRADE_VALUE_PERIOD = 20;
    private static final double RELATIVE_TRADE_VALUE_MIN = 1.2;

    private static final int MARKET_BREADTH_MA60_PERIOD = 60;
    private static final double MARKET_BREADTH_MA60_MIN = 0.55;
    private static final int MARKET_BREADTH_MA20_PERIOD = 20;
    private static final double MARKET_BREADTH_MA20_MIN = 0.60;
    private static final int NEWHIGH_NEWLOW_WINDOW = 20;
    private static final double NEWHIGH_NEWLOW_MIN = 1.30;
    private static final int SECTOR_BREADTH_PERIOD = 20;
    private static final double SECTOR_BREADTH_MIN = 0.55;
    private static final int SECTOR_STRENGTH_PERIOD = 60;
    private static final double SECTOR_STRENGTH_MIN = 0.05;

    private final SymbolRepository symbolRepository;
    private final CandleRepository candleRepository;
    private final StrategyEntryFilterEvaluator strategyEntryFilterEvaluator;
    private final StrategyEntryConditionEvaluator strategyEntryConditionEvaluator;
    private final StrategyRiskFilterEvaluator strategyRiskFilterEvaluator;
    private final StrategySymbolFeatureCacheService strategySymbolFeatureCacheService;

    public StrategyFilterDiagnosticsResponse diagnose(Long userId, StrategyFilterDiagnosticsRequest request) {
        long totalStart = System.nanoTime();
        LocalDate asOfDate = request.getAsOfDate();
        if (asOfDate == null) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_WORKSPACE_PAYLOAD,
                    "진단 기준일(asOfDate)은 필수입니다."
            );
        }
        if (asOfDate.isAfter(LocalDate.now())) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_WORKSPACE_PAYLOAD,
                    "진단 기준일은 오늘 이후일 수 없습니다."
            );
        }

        List<Symbol> candidates = loadKospiKosdaqCandidates();
        long candleLoadStart = System.nanoTime();
        Map<Long, List<Candle>> candleHistoryMap = loadCandleHistory(candidates, asOfDate);
        long candleLoadMs = elapsedMs(candleLoadStart);

        int baseCount = candidates.size();
        List<StrategyFilterDiagnosticsResponse.RuleStep> steps = new ArrayList<>();

        Set<Integer> windows = new LinkedHashSet<>();
        windows.add(MEDIAN_TRADE_DAYS);
        windows.add(RECENT_MIN_TRADE_DAYS);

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
                baseCount,
                baseCount,
                elapsedMs(cacheStart),
                "windows=" + windows
        ));

        addUniverseSteps(candidates, candleHistoryMap, featureSnapshot, baseCount, steps);
        addEntrySteps(candidates, candleHistoryMap, baseCount, steps);
        addRegimeSteps(candidates, candleHistoryMap, baseCount, steps);

        return StrategyFilterDiagnosticsResponse.builder()
                .asOfDate(asOfDate)
                .marketScope("KOSPI+KOSDAQ")
                .candidateCount(baseCount)
                .candleLoadMs(candleLoadMs)
                .totalElapsedMs(elapsedMs(totalStart))
                .steps(steps)
                .build();
    }

    private List<Symbol> loadKospiKosdaqCandidates() {
        return symbolRepository.findActiveSymbolsByStartId(0L).stream()
                .filter(symbol -> symbol.getMarket() == Market.KOSPI || symbol.getMarket() == Market.KOSDAQ)
                .toList();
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

    private void addUniverseSteps(
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap,
            StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot,
            int baseCount,
            List<StrategyFilterDiagnosticsResponse.RuleStep> steps
    ) {
        long listedStart = System.nanoTime();
        int listedPass = 0;
        for (Symbol symbol : candidates) {
            Integer listedDays = featureSnapshot.listedDays(symbol.getId());
            if (listedDays == null) {
                listedDays = candleHistoryMap.getOrDefault(symbol.getId(), List.of()).size();
            }
            if (listedDays >= LISTED_DAYS_MIN) {
                listedPass++;
            }
        }
        steps.add(step(
                "universe",
                "entry-listed-days-min",
                "FILTER",
                baseCount,
                listedPass,
                elapsedMs(listedStart),
                "min=" + LISTED_DAYS_MIN
        ));

        long minPriceStart = System.nanoTime();
        int minPricePass = 0;
        for (Symbol symbol : candidates) {
            Double closePrice = featureSnapshot.closePrice(symbol.getId());
            if (closePrice == null) {
                closePrice = strategyEntryFilterEvaluator.latestAdjClose(
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of())
                );
            }
            if (closePrice != null && closePrice >= MIN_PRICE) {
                minPricePass++;
            }
        }
        steps.add(step(
                "universe",
                "entry-min-price",
                "FILTER",
                baseCount,
                minPricePass,
                elapsedMs(minPriceStart),
                "min=" + MIN_PRICE
        ));

        long medianStart = System.nanoTime();
        int medianPass = 0;
        for (Symbol symbol : candidates) {
            Double median = featureSnapshot.medianTradeValuePositive(symbol.getId(), MEDIAN_TRADE_DAYS);
            if (median == null) {
                median = strategyEntryFilterEvaluator.medianTradeValue(
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                        MEDIAN_TRADE_DAYS
                );
            }
            if (median != null && median >= MEDIAN_TRADE_MIN) {
                medianPass++;
            }
        }
        steps.add(step(
                "universe",
                "entry-median-trade-value-min",
                "FILTER",
                baseCount,
                medianPass,
                elapsedMs(medianStart),
                "days=" + MEDIAN_TRADE_DAYS + ",min=" + MEDIAN_TRADE_MIN
        ));

        long recentMinStart = System.nanoTime();
        int recentMinPass = 0;
        for (Symbol symbol : candidates) {
            Double recentMin = featureSnapshot.recentMinTradeValuePositive(symbol.getId(), RECENT_MIN_TRADE_DAYS);
            if (recentMin == null) {
                recentMin = strategyEntryFilterEvaluator.recentMinTradeValue(
                        candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                        RECENT_MIN_TRADE_DAYS
                );
            }
            if (recentMin != null && recentMin >= RECENT_MIN_TRADE_MIN) {
                recentMinPass++;
            }
        }
        steps.add(step(
                "universe",
                "entry-recent-min-trade-value",
                "FILTER",
                baseCount,
                recentMinPass,
                elapsedMs(recentMinStart),
                "days=" + RECENT_MIN_TRADE_DAYS + ",min=" + RECENT_MIN_TRADE_MIN
        ));
    }

    private void addEntrySteps(
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap,
            int baseCount,
            List<StrategyFilterDiagnosticsResponse.RuleStep> steps
    ) {
        long priceOverMaStart = System.nanoTime();
        int priceOverMaPass = 0;
        for (Symbol symbol : candidates) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Double latest = strategyEntryConditionEvaluator.latestAdjClose(history);
            Double ma = strategyEntryConditionEvaluator.movingAverage(history, PRICE_OVER_MA_PERIOD);
            if (latest != null && ma != null && latest > ma) {
                priceOverMaPass++;
            }
        }
        steps.add(step(
                "entry",
                "ranking-price-over-ma",
                "FILTER",
                baseCount,
                priceOverMaPass,
                elapsedMs(priceOverMaStart),
                "period=" + PRICE_OVER_MA_PERIOD
        ));

        long maBullishStart = System.nanoTime();
        int maBullishPass = 0;
        for (Symbol symbol : candidates) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Double shortMa = strategyEntryConditionEvaluator.movingAverage(history, MA_BULLISH_SHORT);
            Double longMa = strategyEntryConditionEvaluator.movingAverage(history, MA_BULLISH_LONG);
            if (shortMa != null && longMa != null && shortMa > longMa) {
                maBullishPass++;
            }
        }
        steps.add(step(
                "entry",
                "ranking-ma-bullish",
                "FILTER",
                baseCount,
                maBullishPass,
                elapsedMs(maBullishStart),
                "short=" + MA_BULLISH_SHORT + ",long=" + MA_BULLISH_LONG
        ));

        long momentumStart = System.nanoTime();
        int momentumPass = 0;
        for (Symbol symbol : candidates) {
            Double score = strategyEntryConditionEvaluator.momentumScore(
                    candleHistoryMap.getOrDefault(symbol.getId(), List.of())
            );
            if (score != null && score >= MOMENTUM_SCORE_MIN) {
                momentumPass++;
            }
        }
        steps.add(step(
                "entry",
                "ranking-momentum-score-min",
                "FILTER",
                baseCount,
                momentumPass,
                elapsedMs(momentumStart),
                "min=" + MOMENTUM_SCORE_MIN
        ));

        long proximityStart = System.nanoTime();
        int proximityPass = 0;
        for (Symbol symbol : candidates) {
            Double proximity = strategyEntryConditionEvaluator.newHighProximity(
                    candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                    NEW_HIGH_PROXIMITY_WINDOW
            );
            if (proximity != null && proximity >= NEW_HIGH_PROXIMITY_MIN) {
                proximityPass++;
            }
        }
        steps.add(step(
                "entry",
                "ranking-new-high-proximity",
                "FILTER",
                baseCount,
                proximityPass,
                elapsedMs(proximityStart),
                "window=" + NEW_HIGH_PROXIMITY_WINDOW + ",min=" + NEW_HIGH_PROXIMITY_MIN
        ));

        long breakoutStart = System.nanoTime();
        int breakoutPass = 0;
        for (Symbol symbol : candidates) {
            Boolean breakout = strategyEntryConditionEvaluator.breakoutConfirmation(
                    candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                    BREAKOUT_WINDOW
            );
            if (Boolean.TRUE.equals(breakout)) {
                breakoutPass++;
            }
        }
        steps.add(step(
                "entry",
                "ranking-breakout-confirmation",
                "FILTER",
                baseCount,
                breakoutPass,
                elapsedMs(breakoutStart),
                "window=" + BREAKOUT_WINDOW
        ));

        long relativeStart = System.nanoTime();
        int relativePass = 0;
        for (Symbol symbol : candidates) {
            Double relative = strategyEntryConditionEvaluator.relativeTradeValue(
                    candleHistoryMap.getOrDefault(symbol.getId(), List.of()),
                    RELATIVE_TRADE_VALUE_PERIOD
            );
            if (relative != null && relative >= RELATIVE_TRADE_VALUE_MIN) {
                relativePass++;
            }
        }
        steps.add(step(
                "entry",
                "ranking-relative-trade-value",
                "FILTER",
                baseCount,
                relativePass,
                elapsedMs(relativeStart),
                "period=" + RELATIVE_TRADE_VALUE_PERIOD + ",min=" + RELATIVE_TRADE_VALUE_MIN
        ));
    }

    private void addRegimeSteps(
            List<Symbol> candidates,
            Map<Long, List<Candle>> candleHistoryMap,
            int baseCount,
            List<StrategyFilterDiagnosticsResponse.RuleStep> steps
    ) {
        long breadth60Start = System.nanoTime();
        Double breadth60 = strategyRiskFilterEvaluator.marketBreadth(candidates, candleHistoryMap, MARKET_BREADTH_MA60_PERIOD);
        boolean breadth60Pass = breadth60 != null && breadth60 >= MARKET_BREADTH_MA60_MIN;
        steps.add(step(
                "regime",
                "risk-market-breadth-ma60",
                "GATE",
                baseCount,
                breadth60Pass ? baseCount : 0,
                elapsedMs(breadth60Start),
                "value=" + breadth60 + ",min=" + MARKET_BREADTH_MA60_MIN
        ));

        long breadth20Start = System.nanoTime();
        Double breadth20 = strategyRiskFilterEvaluator.marketBreadth(candidates, candleHistoryMap, MARKET_BREADTH_MA20_PERIOD);
        boolean breadth20Pass = breadth20 != null && breadth20 >= MARKET_BREADTH_MA20_MIN;
        steps.add(step(
                "regime",
                "risk-market-breadth-ma20",
                "GATE",
                baseCount,
                breadth20Pass ? baseCount : 0,
                elapsedMs(breadth20Start),
                "value=" + breadth20 + ",min=" + MARKET_BREADTH_MA20_MIN
        ));

        long ratioStart = System.nanoTime();
        Double ratio = strategyRiskFilterEvaluator.newHighNewLowRatio(candidates, candleHistoryMap, NEWHIGH_NEWLOW_WINDOW);
        boolean ratioPass = ratio != null && ratio >= NEWHIGH_NEWLOW_MIN;
        steps.add(step(
                "regime",
                "risk-newhigh-newlow-ratio",
                "GATE",
                baseCount,
                ratioPass ? baseCount : 0,
                elapsedMs(ratioStart),
                "window=" + NEWHIGH_NEWLOW_WINDOW + ",value=" + ratio + ",min=" + NEWHIGH_NEWLOW_MIN
        ));

        long sectorBreadthStart = System.nanoTime();
        Map<String, Double> sectorBreadthMap = strategyRiskFilterEvaluator.buildSectorBreadth(
                candidates,
                candleHistoryMap,
                SECTOR_BREADTH_PERIOD
        );
        int sectorBreadthPass = 0;
        for (Symbol symbol : candidates) {
            Double value = sectorBreadthMap.get(sectorKey(symbol));
            if (value != null && value >= SECTOR_BREADTH_MIN) {
                sectorBreadthPass++;
            }
        }
        steps.add(step(
                "regime",
                "risk-sector-breadth",
                "FILTER",
                baseCount,
                sectorBreadthPass,
                elapsedMs(sectorBreadthStart),
                "period=" + SECTOR_BREADTH_PERIOD + ",min=" + SECTOR_BREADTH_MIN
        ));

        long sectorStrengthStart = System.nanoTime();
        Map<String, Double> sectorStrengthMap = strategyRiskFilterEvaluator.buildSectorStrength(
                candidates,
                candleHistoryMap,
                SECTOR_STRENGTH_PERIOD
        );
        int sectorStrengthPass = 0;
        for (Symbol symbol : candidates) {
            Double value = sectorStrengthMap.get(sectorKey(symbol));
            if (value != null && value >= SECTOR_STRENGTH_MIN) {
                sectorStrengthPass++;
            }
        }
        steps.add(step(
                "regime",
                "risk-sector-strength",
                "FILTER",
                baseCount,
                sectorStrengthPass,
                elapsedMs(sectorStrengthStart),
                "period=" + SECTOR_STRENGTH_PERIOD + ",min=" + SECTOR_STRENGTH_MIN
        ));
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
