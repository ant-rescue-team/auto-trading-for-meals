package com.atm.domain.strategy.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.entity.FundamentalSnapshotDaily;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.marketdata.repository.FundamentalSnapshotDailyRepository;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyScopeMarket;
import com.atm.domain.strategy.entity.StrategyScopeSector;
import com.atm.domain.strategy.entity.StrategyScopeSectorMajor;
import com.atm.domain.strategy.entity.StrategyScopeSymbol;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@Slf4j
public class StrategySelectionService {

    private static final String DEFAULT_PRIMARY_PRIORITY_CODE = "new-high-proximity";
    private static final String DEFAULT_PRIORITY_DIRECTION = "DESC";
    private static final int MEDIAN_TRADE_VALUE_WINDOW = 20;
    private static final int DEFAULT_LOOKBACK_TRADING_DAYS = MEDIAN_TRADE_VALUE_WINDOW;
    private static final double LOOKBACK_CALENDAR_DAY_MULTIPLIER = 1.6;
    private static final int LOOKBACK_CALENDAR_DAY_BUFFER = 14;
    private static final long PERF_SLOW_PHASE_THRESHOLD_MS = 500L;

    private final SymbolRepository symbolRepository;
    private final CandleRepository candleRepository;
    private final FundamentalSnapshotDailyRepository fundamentalSnapshotDailyRepository;
    private final StrategyEntryConditionConfigResolver strategyEntryConditionConfigResolver;
    private final StrategyEntryFilterConfigResolver strategyEntryFilterConfigResolver;
    private final StrategyRiskFilterConfigResolver strategyRiskFilterConfigResolver;
    private final StrategyUniverseFilterService strategyUniverseFilterService;
    private final StrategyEntryFilterService strategyEntryFilterService;
    private final StrategyRegimeFilterService strategyRegimeFilterService;
    private final StrategySymbolFeatureCacheService strategySymbolFeatureCacheService;

    public List<CandidateSelection> rankPrimaryCandidates(StrategyDraft draft, LocalDate asOfDate, int limit) {
        return rankPrimaryCandidatesInternal(draft, asOfDate, limit, false, null);
    }

    public List<CandidateSelection> rankPrimaryCandidatesWithDiagnostics(StrategyDraft draft, LocalDate asOfDate, int limit) {
        return rankPrimaryCandidatesInternal(draft, asOfDate, limit, true, null);
    }

    public List<CandidateSelection> rankPrimaryCandidates(
            StrategyDraft draft,
            LocalDate asOfDate,
            int limit,
            PreparedRankingData preparedRankingData
    ) {
        return rankPrimaryCandidatesInternal(draft, asOfDate, limit, false, preparedRankingData);
    }

    public List<CandidateSelection> rankPrimaryCandidatesWithDiagnostics(
            StrategyDraft draft,
            LocalDate asOfDate,
            int limit,
            PreparedRankingData preparedRankingData
    ) {
        return rankPrimaryCandidatesInternal(draft, asOfDate, limit, true, preparedRankingData);
    }

    private List<CandidateSelection> rankPrimaryCandidatesInternal(
            StrategyDraft draft,
            LocalDate asOfDate,
            int limit,
            boolean enableRuleLogging,
            PreparedRankingData preparedRankingData
    ) {
        long totalStartNs = System.nanoTime();
        long listCandidateMs;
        long candleLoadMs = 0L;
        long universeFilterMs = 0L;
        long entryFilterMs = 0L;
        long regimeFilterMs = 0L;
        long snapshotLoadMs = 0L;
        long primarySectorMetricMs = 0L;
        long secondarySectorMetricMs = 0L;
        long featureCacheMs = 0L;
        long tieBreakMs = 0L;
        long scoreSortMs = 0L;
        int lookbackTradingDays = resolveLookbackTradingDays(draft);
        int lookbackCalendarDays = resolveLookbackCalendarDays(lookbackTradingDays);

        long listCandidateStartNs = System.nanoTime();
        List<Symbol> candidateSymbols = preparedRankingData != null
                ? preparedRankingData.candidateSymbols()
                : listCandidateSymbols(draft);
        listCandidateMs = elapsedMs(listCandidateStartNs);
        if (candidateSymbols.isEmpty()) {
            if (enableRuleLogging) {
                log.info("[StrategySelection][INIT] no scoped candidate symbols strategyId={} asOfDate={}",
                        draft.getId(), asOfDate);
            }
            long totalMs = elapsedMs(totalStartNs);
            log.info("[StrategySelection][PERF] phase=RANK_PRIMARY_CANDIDATES strategyId={} asOfDate={} totalMs={} listCandidatesMs={} loadCandleHistoryMs={} universeFilterMs={} entryFilterMs={} regimeFilterMs={} snapshotLoadMs={} primarySectorMetricMs={} secondarySectorMetricMs={} featureCacheMs={} tieBreakMs={} scoreSortMs={} scoped={} universePassed={} entryPassed={} regimePassed={} ranked={} limit={} lookbackTradingDays={} lookbackCalendarDays={} primaryPriority={} secondaryPriority={} candidateEmpty={}",
                    draft != null ? draft.getId() : null,
                    asOfDate,
                    totalMs,
                    listCandidateMs,
                    candleLoadMs,
                    universeFilterMs,
                    entryFilterMs,
                    regimeFilterMs,
                    snapshotLoadMs,
                    primarySectorMetricMs,
                    secondarySectorMetricMs,
                    featureCacheMs,
                    tieBreakMs,
                    scoreSortMs,
                    0,
                    0,
                    0,
                    0,
                    0,
                    limit,
                    lookbackTradingDays,
                    lookbackCalendarDays,
                    null,
                    null,
                    true);
            return List.of();
        }

        long candleLoadStartNs = System.nanoTime();
        Map<Long, List<Candle>> candleHistoryMap = preparedRankingData != null
                ? preparedRankingData.candleHistoryAsOf(asOfDate)
                : loadCandleHistory(candidateSymbols, asOfDate, lookbackCalendarDays);
        candleLoadMs = elapsedMs(candleLoadStartNs);
        long universeFilterStartNs = System.nanoTime();
        List<Symbol> universeFilteredSymbols = strategyUniverseFilterService.apply(
                draft,
                candidateSymbols,
                candleHistoryMap,
                asOfDate,
                enableRuleLogging
        );
        universeFilterMs = elapsedMs(universeFilterStartNs);
        long entryFilterStartNs = System.nanoTime();
        List<Symbol> entryFilteredSymbols = strategyEntryFilterService.apply(
                draft,
                universeFilteredSymbols,
                candleHistoryMap,
                asOfDate,
                enableRuleLogging
        );
        entryFilterMs = elapsedMs(entryFilterStartNs);
        long regimeFilterStartNs = System.nanoTime();
        List<Symbol> regimeFilteredSymbols = strategyRegimeFilterService.apply(
                draft,
                entryFilteredSymbols,
                universeFilteredSymbols,
                candleHistoryMap,
                asOfDate,
                enableRuleLogging
        );
        regimeFilterMs = elapsedMs(regimeFilterStartNs);
        String primaryPriorityCode = normalizePriorityCode(draft.getPrimaryBuyPriorityCode());
        String primaryDirection = normalizeDirection(draft.getPrimaryBuyPriorityDirection(), primaryPriorityCode);
        String secondaryPriorityCode = normalizeSecondaryPriorityCode(draft.getSecondaryBuyPriorityCode());
        String secondaryDirection = secondaryPriorityCode != null
                ? normalizeDirection(draft.getSecondaryBuyPriorityDirection(), secondaryPriorityCode)
                : null;

        Set<String> requiredMetricCodes = new LinkedHashSet<>();
        requiredMetricCodes.add(primaryPriorityCode);
        if (secondaryPriorityCode != null) {
            requiredMetricCodes.add(secondaryPriorityCode);
        }

        long snapshotLoadStartNs = System.nanoTime();
        Map<Long, FundamentalSnapshotDaily> snapshotMap = loadSnapshotsIfNeeded(requiredMetricCodes, regimeFilteredSymbols, asOfDate);
        snapshotLoadMs = elapsedMs(snapshotLoadStartNs);
        long primarySectorMetricStartNs = System.nanoTime();
        Map<String, Double> primarySectorMetricMap = loadSectorMetricIfNeeded(primaryPriorityCode, regimeFilteredSymbols, candleHistoryMap);
        primarySectorMetricMs = elapsedMs(primarySectorMetricStartNs);
        long secondarySectorMetricStartNs = System.nanoTime();
        Map<String, Double> secondarySectorMetricMap = secondaryPriorityCode != null
                ? loadSectorMetricIfNeeded(secondaryPriorityCode, regimeFilteredSymbols, candleHistoryMap)
                : Map.of();
        secondarySectorMetricMs = elapsedMs(secondarySectorMetricStartNs);

        Set<Integer> featureWindows = new LinkedHashSet<>();
        featureWindows.add(MEDIAN_TRADE_VALUE_WINDOW);
        long featureCacheStartNs = System.nanoTime();
        StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot = strategySymbolFeatureCacheService.getOrCompute(
                regimeFilteredSymbols,
                asOfDate,
                featureWindows,
                candleHistoryMap
        );
        featureCacheMs = elapsedMs(featureCacheStartNs);
        long tieBreakStartNs = System.nanoTime();
        Map<Long, Double> tieBreakMetricMap = buildMedianTradeValueTieBreak(
                regimeFilteredSymbols,
                candleHistoryMap,
                featureSnapshot
        );
        tieBreakMs = elapsedMs(tieBreakStartNs);

        long scoreSortStartNs = System.nanoTime();
        List<CandidateSelection> ranked = regimeFilteredSymbols.stream()
                .map(symbol -> toScoredSymbol(
                        symbol,
                        primaryPriorityCode,
                        secondaryPriorityCode,
                        candleHistoryMap,
                        snapshotMap,
                        primarySectorMetricMap,
                        secondarySectorMetricMap,
                        tieBreakMetricMap,
                        featureSnapshot
                ))
                .filter(Objects::nonNull)
                .sorted(buildComparator(primaryDirection, secondaryPriorityCode != null ? secondaryDirection : null))
                .limit(limit)
                .toList();
        scoreSortMs = elapsedMs(scoreSortStartNs);

        long totalMs = elapsedMs(totalStartNs);
        log.info("[StrategySelection][PERF] phase=RANK_PRIMARY_CANDIDATES strategyId={} asOfDate={} totalMs={} listCandidatesMs={} loadCandleHistoryMs={} universeFilterMs={} entryFilterMs={} regimeFilterMs={} snapshotLoadMs={} primarySectorMetricMs={} secondarySectorMetricMs={} featureCacheMs={} tieBreakMs={} scoreSortMs={} scoped={} universePassed={} entryPassed={} regimePassed={} ranked={} limit={} lookbackTradingDays={} lookbackCalendarDays={} primaryPriority={} secondaryPriority={}",
                draft != null ? draft.getId() : null,
                asOfDate,
                totalMs,
                listCandidateMs,
                candleLoadMs,
                universeFilterMs,
                entryFilterMs,
                regimeFilterMs,
                snapshotLoadMs,
                primarySectorMetricMs,
                secondarySectorMetricMs,
                featureCacheMs,
                tieBreakMs,
                scoreSortMs,
                candidateSymbols.size(),
                universeFilteredSymbols.size(),
                entryFilteredSymbols.size(),
                regimeFilteredSymbols.size(),
                ranked.size(),
                limit,
                lookbackTradingDays,
                lookbackCalendarDays,
                primaryPriorityCode,
                secondaryPriorityCode);

        if (totalMs >= PERF_SLOW_PHASE_THRESHOLD_MS) {
            log.info("[StrategySelection][PERF][SLOW] strategyId={} asOfDate={} totalMs={} scoped={} ranked={}",
                    draft != null ? draft.getId() : null,
                    asOfDate,
                    totalMs,
                    candidateSymbols.size(),
                    ranked.size());
        }

        if (enableRuleLogging) {
            long candleReadyCount = candleHistoryMap.values().stream()
                    .filter(history -> history != null && !history.isEmpty())
                    .count();
            log.info("[StrategySelection][INIT] candidate ranking strategyId={} asOfDate={} scoped={} universePassed={} entryPassed={} regimePassed={} candleReady={} ranked={} primaryPriority={} primaryDirection={} secondaryPriority={} secondaryDirection={}",
                    draft.getId(),
                    asOfDate,
                    candidateSymbols.size(),
                    universeFilteredSymbols.size(),
                    entryFilteredSymbols.size(),
                    regimeFilteredSymbols.size(),
                    candleReadyCount,
                    ranked.size(),
                    primaryPriorityCode,
                    primaryDirection,
                    secondaryPriorityCode,
                    secondaryPriorityCode != null ? secondaryDirection : null);
        }
        return ranked;
    }

    public List<Symbol> listCandidateSymbols(StrategyDraft draft) {
        if ("symbols".equalsIgnoreCase(draft.getTargetMode()) && !draft.getScopeSymbols().isEmpty()) {
            List<Long> symbolIds = draft.getScopeSymbols().stream()
                    .map(StrategyScopeSymbol::getSymbolId)
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList();
            return symbolRepository.findAllById(symbolIds).stream()
                    .filter(Symbol::isActive)
                    .sorted(Comparator.comparing(Symbol::getId))
                    .toList();
        }

        Set<String> scopeMarkets = draft.getScopeMarkets().stream()
                .map(StrategyScopeMarket::getMarket)
                .filter(Objects::nonNull)
                .map(String::trim)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Set<String> sectorMajors = draft.getScopeSectorMajors().stream()
                .map(StrategyScopeSectorMajor::getSectorMajor)
                .filter(Objects::nonNull)
                .map(String::trim)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Set<String> sectors = draft.getScopeSectors().stream()
                .map(scope -> scope.getSectorMajor().trim() + "::" + scope.getSector().trim())
                .collect(Collectors.toCollection(LinkedHashSet::new));

        return symbolRepository.findActiveSymbolsByStartId(0L).stream()
                .filter(symbol -> matchesUniverse(symbol, scopeMarkets))
                .filter(symbol -> matchesSector(symbol, sectorMajors, sectors))
                .toList();
    }

    public PreparedRankingData prepareRankingData(StrategyDraft draft, LocalDate startDate, LocalDate endDate) {
        long totalStartNs = System.nanoTime();
        int lookbackTradingDays = resolveLookbackTradingDays(draft);
        int lookbackCalendarDays = resolveLookbackCalendarDays(lookbackTradingDays);
        long listCandidatesStartNs = System.nanoTime();
        List<Symbol> candidateSymbols = listCandidateSymbols(draft);
        long listCandidatesMs = elapsedMs(listCandidatesStartNs);
        if (candidateSymbols.isEmpty()) {
            long totalMs = elapsedMs(totalStartNs);
            log.info("[StrategySelection][PERF] phase=PRELOAD_RANKING_DATA strategyId={} startDate={} endDate={} totalMs={} listCandidatesMs={} loadCandleHistoryMs={} scoped={} candleSymbols={} candleRows={} lookbackTradingDays={} lookbackCalendarDays={} candidateEmpty={}",
                    draft != null ? draft.getId() : null,
                    startDate,
                    endDate,
                    totalMs,
                    listCandidatesMs,
                    0,
                    0,
                    0,
                    0,
                    lookbackTradingDays,
                    lookbackCalendarDays,
                    true);
            return PreparedRankingData.empty();
        }

        Instant from = startDate.minusDays(lookbackCalendarDays).atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant to = endDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        List<Long> symbolIds = candidateSymbols.stream().map(Symbol::getId).toList();
        long candleLoadStartNs = System.nanoTime();
        List<Candle> loadedRows = candleRepository.findBySymbolIdInAndTimeframeAndTsBetweenOrderBySymbolIdAscTsAsc(
                symbolIds,
                CandleTimeframe.D,
                from,
                to
        );
        long candleLoadMs = elapsedMs(candleLoadStartNs);

        Map<Long, List<Candle>> groupedRows = loadedRows.stream()
                .collect(Collectors.groupingBy(Candle::getSymbolId, LinkedHashMap::new, Collectors.toList()));
        PreparedRankingData preparedRankingData = PreparedRankingData.from(candidateSymbols, groupedRows);

        long totalMs = elapsedMs(totalStartNs);
        log.info("[StrategySelection][PERF] phase=PRELOAD_RANKING_DATA strategyId={} startDate={} endDate={} totalMs={} listCandidatesMs={} loadCandleHistoryMs={} scoped={} candleSymbols={} candleRows={} lookbackTradingDays={} lookbackCalendarDays={} candidateEmpty={}",
                draft != null ? draft.getId() : null,
                startDate,
                endDate,
                totalMs,
                listCandidatesMs,
                candleLoadMs,
                preparedRankingData.scopedSymbolCount(),
                preparedRankingData.candleSymbolCount(),
                preparedRankingData.candleRowCount(),
                lookbackTradingDays,
                lookbackCalendarDays,
                false);

        if (totalMs >= PERF_SLOW_PHASE_THRESHOLD_MS) {
            log.info("[StrategySelection][PERF][SLOW] phase=PRELOAD_RANKING_DATA strategyId={} totalMs={} scoped={} candleRows={}",
                    draft != null ? draft.getId() : null,
                    totalMs,
                    preparedRankingData.scopedSymbolCount(),
                    preparedRankingData.candleRowCount());
        }

        return preparedRankingData;
    }

    private boolean matchesUniverse(Symbol symbol, Set<String> scopeMarkets) {
        if (scopeMarkets.isEmpty()) {
            return true;
        }
        return scopeMarkets.stream().anyMatch(scope -> switch (scope) {
            case "KOSPI200" -> symbol.isKospi200();
            default -> symbol.getMarket() != null && scope.equalsIgnoreCase(symbol.getMarket().name());
        });
    }

    private boolean matchesSector(Symbol symbol, Set<String> sectorMajors, Set<String> sectors) {
        if (!sectors.isEmpty()) {
            String major = symbol.getSectorMajor() == null ? "" : symbol.getSectorMajor().trim();
            String sector = symbol.getSector() == null ? "" : symbol.getSector().trim();
            return sectors.contains(major + "::" + sector);
        }
        if (!sectorMajors.isEmpty()) {
            String major = symbol.getSectorMajor() == null ? "" : symbol.getSectorMajor().trim();
            return sectorMajors.contains(major);
        }
        return true;
    }

    private Map<Long, List<Candle>> loadCandleHistory(List<Symbol> symbols, LocalDate asOfDate, int lookbackCalendarDays) {
        List<Long> symbolIds = symbols.stream().map(Symbol::getId).toList();
        Instant from = asOfDate.minusDays(lookbackCalendarDays).atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant to = asOfDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        return candleRepository.findBySymbolIdInAndTimeframeAndTsBetweenOrderBySymbolIdAscTsAsc(
                        symbolIds,
                        CandleTimeframe.D,
                        from,
                        to
                ).stream()
                .collect(Collectors.groupingBy(Candle::getSymbolId, LinkedHashMap::new, Collectors.toList()));
    }

    private Map<Long, FundamentalSnapshotDaily> loadSnapshotsIfNeeded(
            Set<String> priorityCodes,
            List<Symbol> symbols,
            LocalDate asOfDate
    ) {
        boolean requiresSnapshot = priorityCodes != null
                && priorityCodes.stream().anyMatch(code -> Set.of("per-ttm", "pbr").contains(code));
        if (!requiresSnapshot || symbols.isEmpty()) {
            return Map.of();
        }
        List<Long> symbolIds = symbols.stream().map(Symbol::getId).toList();
        return fundamentalSnapshotDailyRepository.findLatestSnapshots(symbolIds, asOfDate).stream()
                .collect(Collectors.toMap(item -> item.getId().getSymbolId(), item -> item));
    }

    private Map<String, Double> loadSectorMetricIfNeeded(
            String priorityCode,
            List<Symbol> symbols,
            Map<Long, List<Candle>> candleHistoryMap
    ) {
        if ("sector-breadth".equals(priorityCode)) {
            return buildSectorBreadth(symbols, candleHistoryMap);
        }
        if ("sector-strength".equals(priorityCode)) {
            return buildSectorStrength(symbols, candleHistoryMap);
        }
        return Map.of();
    }

    private Map<Long, Double> buildMedianTradeValueTieBreak(
            List<Symbol> symbols,
            Map<Long, List<Candle>> candleHistoryMap,
            StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot
    ) {
        Map<Long, Double> tieBreak = new HashMap<>();
        for (Symbol symbol : symbols) {
            Double metric = featureSnapshot.medianTradeValueNonNull(symbol.getId(), MEDIAN_TRADE_VALUE_WINDOW);
            if (metric == null) {
                List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
                metric = medianTradeValue(history, MEDIAN_TRADE_VALUE_WINDOW);
            }
            tieBreak.put(symbol.getId(), metric != null ? metric : -1.0);
        }
        return tieBreak;
    }

    private Map<String, Double> buildSectorBreadth(List<Symbol> symbols, Map<Long, List<Candle>> candleHistoryMap) {
        Map<String, List<Double>> grouped = new HashMap<>();
        for (Symbol symbol : symbols) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Double latest = latestAdjClose(history);
            Double ma20 = movingAverage(history, 20);
            if (latest == null || ma20 == null || ma20 <= 0) {
                continue;
            }
            String key = sectorKey(symbol);
            grouped.computeIfAbsent(key, ignored -> new ArrayList<>())
                    .add(latest > ma20 ? 1.0 : 0.0);
        }

        Map<String, Double> result = new HashMap<>();
        grouped.forEach((key, values) -> result.put(
                key,
                values.stream().mapToDouble(Double::doubleValue).average().orElse(0.0)
        ));
        return result;
    }

    private Map<String, Double> buildSectorStrength(List<Symbol> symbols, Map<Long, List<Candle>> candleHistoryMap) {
        Map<String, List<Double>> grouped = new HashMap<>();
        for (Symbol symbol : symbols) {
            List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
            Double score = trailingReturn(history, 20);
            if (score == null) {
                continue;
            }
            grouped.computeIfAbsent(sectorKey(symbol), ignored -> new ArrayList<>()).add(score);
        }

        Map<String, Double> result = new HashMap<>();
        grouped.forEach((key, values) -> result.put(
                key,
                values.stream().mapToDouble(Double::doubleValue).average().orElse(0.0)
        ));
        return result;
    }

    private CandidateSelection toScoredSymbol(
            Symbol symbol,
            String primaryPriorityCode,
            String secondaryPriorityCode,
            Map<Long, List<Candle>> candleHistoryMap,
            Map<Long, FundamentalSnapshotDaily> snapshotMap,
            Map<String, Double> primarySectorMetricMap,
            Map<String, Double> secondarySectorMetricMap,
            Map<Long, Double> tieBreakMetricMap,
            StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot
    ) {
        List<Candle> history = candleHistoryMap.getOrDefault(symbol.getId(), List.of());
        Double primaryScore = resolvePriorityScore(
                symbol,
                history,
                primaryPriorityCode,
                snapshotMap,
                primarySectorMetricMap,
                featureSnapshot
        );
        if (primaryScore == null) {
            return null;
        }

        Double secondaryScore = null;
        if (secondaryPriorityCode != null) {
            secondaryScore = resolvePriorityScore(
                    symbol,
                    history,
                    secondaryPriorityCode,
                    snapshotMap,
                    secondarySectorMetricMap,
                    featureSnapshot
            );
            if (secondaryScore == null) {
                return null;
            }
        }

        return new CandidateSelection(
                symbol,
                primaryScore,
                secondaryScore,
                tieBreakMetricMap.getOrDefault(symbol.getId(), -1.0)
        );
    }

    private Double resolvePriorityScore(
            Symbol symbol,
            List<Candle> history,
            String priorityCode,
            Map<Long, FundamentalSnapshotDaily> snapshotMap,
            Map<String, Double> sectorMetricMap,
            StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot
    ) {
        return switch (priorityCode) {
            case "momentum-score" -> momentumScore(history);
            case "breakout-strength" -> breakoutStrength(history);
            case "new-high-proximity" -> newHighProximity(history);
            case "relative-trade-value" -> relativeTradeValue(history);
            case "sector-breadth", "sector-strength" -> sectorMetricMap.get(sectorKey(symbol));
            case "median-trade-value-20" -> resolveMedianTradeValueScore(symbol.getId(), history, featureSnapshot);
            case "per-ttm" -> extractPositivePer(snapshotMap.get(symbol.getId()));
            case "pbr" -> extractPositivePbr(snapshotMap.get(symbol.getId()));
            default -> momentumScore(history);
        };
    }

    private Comparator<CandidateSelection> buildComparator(String primaryDirection, String secondaryDirection) {
        Comparator<CandidateSelection> primary = Comparator.comparingDouble(CandidateSelection::primaryScore);
        if ("DESC".equals(primaryDirection)) {
            primary = primary.reversed();
        }

        Comparator<CandidateSelection> comparator = primary;
        if (secondaryDirection != null) {
            Comparator<CandidateSelection> secondary = Comparator.comparingDouble(
                    candidate -> candidate.secondaryScore() != null ? candidate.secondaryScore() : 0.0
            );
            if ("DESC".equals(secondaryDirection)) {
                secondary = secondary.reversed();
            }
            comparator = comparator.thenComparing(secondary);
        }

        return comparator
                .thenComparing(Comparator.comparingDouble(CandidateSelection::tieBreak).reversed())
                .thenComparing(item -> item.symbol().getId());
    }

    private String normalizePriorityCode(String raw) {
        return raw != null && !raw.isBlank() ? raw.trim() : DEFAULT_PRIMARY_PRIORITY_CODE;
    }

    private String normalizeSecondaryPriorityCode(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return raw.trim();
    }

    private String normalizeDirection(String raw, String priorityCode) {
        if ("ASC".equalsIgnoreCase(raw)) {
            return "ASC";
        }
        if ("DESC".equalsIgnoreCase(raw)) {
            return "DESC";
        }
        if (Set.of("per-ttm", "pbr").contains(priorityCode)) {
            return "ASC";
        }
        return DEFAULT_PRIORITY_DIRECTION;
    }

    private String sectorKey(Symbol symbol) {
        String major = symbol.getSectorMajor() == null ? "" : symbol.getSectorMajor().trim();
        String sector = symbol.getSector() == null ? "" : symbol.getSector().trim();
        return major + "::" + sector;
    }

    private Double latestAdjClose(List<Candle> history) {
        if (history.isEmpty()) {
            return null;
        }
        Candle last = history.get(history.size() - 1);
        return last.getAdjClose() != null ? last.getAdjClose() : last.getClose();
    }

    private Double movingAverage(List<Candle> history, int period) {
        if (history.size() < period) {
            return null;
        }
        return history.subList(history.size() - period, history.size()).stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .average()
                .orElse(Double.NaN);
    }

    private Double trailingReturn(List<Candle> history, int days) {
        if (history.size() <= days) {
            return null;
        }
        Double latest = adjClose(history.get(history.size() - 1));
        Double base = adjClose(history.get(history.size() - 1 - days));
        if (latest == null || base == null || base <= 0) {
            return null;
        }
        return (latest / base - 1.0) * 100.0;
    }

    private Double momentumScore(List<Candle> history) {
        Double ret20 = trailingReturn(history, 20);
        Double ret60 = trailingReturn(history, 60);
        Double ret120 = trailingReturn(history, 120);
        if (ret20 == null || ret60 == null || ret120 == null) {
            return null;
        }
        return ret20 * 0.5 + ret60 * 0.3 + ret120 * 0.2;
    }

    private Double breakoutStrength(List<Candle> history) {
        if (history.size() < 61) {
            return null;
        }
        Double latest = adjClose(history.get(history.size() - 1));
        Double prevHigh = history.subList(history.size() - 61, history.size() - 1).stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .max()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(prevHigh) || prevHigh <= 0) {
            return null;
        }
        return (latest / prevHigh - 1.0) * 100.0;
    }

    private Double newHighProximity(List<Candle> history) {
        if (history.size() < 20) {
            return null;
        }
        int window = Math.min(252, history.size());
        List<Candle> sample = history.subList(history.size() - window, history.size());
        Double latest = adjClose(sample.get(sample.size() - 1));
        Double hhv = sample.stream()
                .map(this::adjClose)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .max()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(hhv) || hhv <= 0) {
            return null;
        }
        return latest / hhv;
    }

    private Double relativeTradeValue(List<Candle> history) {
        if (history.size() < 20) {
            return null;
        }
        List<Candle> sample = history.subList(history.size() - 20, history.size());
        Double latest = sample.get(sample.size() - 1).getTradeValue();
        double average = sample.stream()
                .map(Candle::getTradeValue)
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .average()
                .orElse(Double.NaN);
        if (latest == null || !Double.isFinite(average) || average <= 0) {
            return null;
        }
        return latest / average;
    }

    private Double resolveMedianTradeValueScore(
            Long symbolId,
            List<Candle> history,
            StrategySymbolFeatureCacheService.FeatureSnapshot featureSnapshot
    ) {
        Double cachedMedian = featureSnapshot.medianTradeValueNonNull(symbolId, MEDIAN_TRADE_VALUE_WINDOW);
        if (cachedMedian != null) {
            return cachedMedian;
        }
        return medianTradeValue(history, MEDIAN_TRADE_VALUE_WINDOW);
    }

    private Double medianTradeValue(List<Candle> history, int period) {
        if (history.size() < period) {
            return null;
        }
        List<Double> values = history.subList(history.size() - period, history.size()).stream()
                .map(Candle::getTradeValue)
                .filter(Objects::nonNull)
                .sorted()
                .toList();
        if (values.size() < period) {
            return null;
        }
        int mid = values.size() / 2;
        if (values.size() % 2 == 0) {
            return (values.get(mid - 1) + values.get(mid)) / 2.0;
        }
        return values.get(mid);
    }

    private Double extractPositivePer(FundamentalSnapshotDaily snapshot) {
        if (snapshot == null || snapshot.getPerTtm() == null) {
            return null;
        }
        double value = snapshot.getPerTtm().doubleValue();
        return value > 0 ? value : null;
    }

    private Double extractPositivePbr(FundamentalSnapshotDaily snapshot) {
        if (snapshot == null || snapshot.getPbr() == null) {
            return null;
        }
        double value = snapshot.getPbr().doubleValue();
        return value > 0 ? value : null;
    }

    private Double adjClose(Candle candle) {
        return candle.getAdjClose() != null ? candle.getAdjClose() : candle.getClose();
    }

    private int resolveLookbackCalendarDays(int tradingLookbackDays) {
        return Math.max(
                (int) Math.ceil(tradingLookbackDays * LOOKBACK_CALENDAR_DAY_MULTIPLIER) + LOOKBACK_CALENDAR_DAY_BUFFER,
                LOOKBACK_CALENDAR_DAY_BUFFER
        );
    }

    private int resolveLookbackTradingDays(StrategyDraft draft) {
        int required = DEFAULT_LOOKBACK_TRADING_DAYS;
        required = Math.max(required, lookbackByPriority(normalizePriorityCode(draft != null ? draft.getPrimaryBuyPriorityCode() : null)));
        required = Math.max(required, lookbackByPriority(normalizeSecondaryPriorityCode(draft != null ? draft.getSecondaryBuyPriorityCode() : null)));
        required = Math.max(required, MEDIAN_TRADE_VALUE_WINDOW);

        StrategyEntryFilterEvaluator.EntryRuleConfigs entryFilterConfigs = strategyEntryFilterConfigResolver.resolve(draft);
        if (entryFilterConfigs != null) {
            required = addLookback(required, entryFilterConfigs.medianTradeValueDays(), 0);
            required = addLookback(required, entryFilterConfigs.recentMinTradeValueDays(), 0);
            required = addLookback(required, entryFilterConfigs.listedDaysMin(), 0);
        }

        StrategyEntryConditionEvaluator.EntryConditionConfigs entryConditionConfigs = strategyEntryConditionConfigResolver.resolve(draft);
        if (entryConditionConfigs != null) {
            required = addLookback(required, entryConditionConfigs.priceOverMaPeriod(), 0);
            required = addLookback(required, entryConditionConfigs.maBullishShortPeriod(), 0);
            required = addLookback(required, entryConditionConfigs.maBullishLongPeriod(), 0);
            required = addLookback(required, entryConditionConfigs.newHighProximityWindow(), 0);
            required = addLookback(required, entryConditionConfigs.breakoutConfirmationWindow(), 1);
            required = addLookback(required, entryConditionConfigs.relativeTradeValuePeriod(), 0);
            if (entryConditionConfigs.momentumScoreMin() != null) {
                required = Math.max(required, 121);
            }
        }

        StrategyRiskFilterEvaluator.RegimeRuleConfigs riskConfigs = strategyRiskFilterConfigResolver.resolve(draft);
        if (riskConfigs != null) {
            if (riskConfigs.marketBreadthMa60Min() != null) {
                required = Math.max(required, 60);
            }
            if (riskConfigs.marketBreadthMa20Min() != null) {
                required = Math.max(required, 20);
            }
            required = addLookback(required, riskConfigs.newHighNewLowRatioWindow(), 1);
            required = addLookback(required, riskConfigs.sectorBreadthPeriod(), 0);
            required = addLookback(required, riskConfigs.sectorStrengthPeriod(), 1);
        }

        return Math.max(required, MEDIAN_TRADE_VALUE_WINDOW);
    }

    private int addLookback(int current, Integer period, int extraDays) {
        if (period == null || period <= 0) {
            return current;
        }
        return Math.max(current, period + extraDays);
    }

    private int lookbackByPriority(String priorityCode) {
        if (priorityCode == null || priorityCode.isBlank()) {
            return 0;
        }
        return switch (priorityCode) {
            case "momentum-score" -> 121;
            case "breakout-strength" -> 61;
            case "new-high-proximity" -> 252;
            case "relative-trade-value" -> 20;
            case "median-trade-value-20" -> MEDIAN_TRADE_VALUE_WINDOW;
            case "sector-breadth" -> 20;
            case "sector-strength" -> 21;
            default -> 0;
        };
    }

    public static class PreparedRankingData {
        private static final PreparedRankingData EMPTY = new PreparedRankingData(List.of(), Map.of(), 0);

        private final List<Symbol> candidateSymbols;
        private final Map<Long, SymbolCandleSeries> symbolCandleSeriesMap;
        private final int candleRowCount;

        private PreparedRankingData(
                List<Symbol> candidateSymbols,
                Map<Long, SymbolCandleSeries> symbolCandleSeriesMap,
                int candleRowCount
        ) {
            this.candidateSymbols = candidateSymbols;
            this.symbolCandleSeriesMap = symbolCandleSeriesMap;
            this.candleRowCount = candleRowCount;
        }

        public static PreparedRankingData empty() {
            return EMPTY;
        }

        public static PreparedRankingData from(
                List<Symbol> candidateSymbols,
                Map<Long, List<Candle>> groupedRows
        ) {
            if (candidateSymbols == null || candidateSymbols.isEmpty()) {
                return EMPTY;
            }
            Map<Long, SymbolCandleSeries> seriesMap = new LinkedHashMap<>();
            int rows = 0;
            for (Map.Entry<Long, List<Candle>> entry : groupedRows.entrySet()) {
                List<Candle> candles = entry.getValue();
                if (candles == null || candles.isEmpty()) {
                    continue;
                }
                rows += candles.size();
                seriesMap.put(entry.getKey(), new SymbolCandleSeries(candles));
            }
            return new PreparedRankingData(List.copyOf(candidateSymbols), seriesMap, rows);
        }

        public List<Symbol> candidateSymbols() {
            return candidateSymbols;
        }

        public int scopedSymbolCount() {
            return candidateSymbols.size();
        }

        public int candleSymbolCount() {
            return symbolCandleSeriesMap.size();
        }

        public int candleRowCount() {
            return candleRowCount;
        }

        public Map<Long, List<Candle>> candleHistoryAsOf(LocalDate asOfDate) {
            if (asOfDate == null || candidateSymbols.isEmpty() || symbolCandleSeriesMap.isEmpty()) {
                return Map.of();
            }
            Map<Long, List<Candle>> historyMap = new LinkedHashMap<>();
            for (Symbol candidateSymbol : candidateSymbols) {
                if (candidateSymbol == null || candidateSymbol.getId() == null) {
                    continue;
                }
                SymbolCandleSeries symbolSeries = symbolCandleSeriesMap.get(candidateSymbol.getId());
                if (symbolSeries == null) {
                    continue;
                }
                int endExclusiveIndex = symbolSeries.endExclusiveIndex(asOfDate);
                if (endExclusiveIndex <= 0) {
                    continue;
                }
                historyMap.put(candidateSymbol.getId(), symbolSeries.candles().subList(0, endExclusiveIndex));
            }
            return historyMap;
        }
    }

    private record SymbolCandleSeries(List<Candle> candles, List<LocalDate> candleDates) {
        private SymbolCandleSeries(List<Candle> candles) {
            this(
                    candles,
                    candles.stream()
                            .map(candle -> candle.getTs().atZone(ZoneOffset.UTC).toLocalDate())
                            .toList()
            );
        }

        private int endExclusiveIndex(LocalDate asOfDate) {
            int low = 0;
            int high = candleDates.size();
            while (low < high) {
                int mid = (low + high) >>> 1;
                if (!candleDates.get(mid).isAfter(asOfDate)) {
                    low = mid + 1;
                } else {
                    high = mid;
                }
            }
            return low;
        }
    }

    public record CandidateSelection(Symbol symbol, double primaryScore, Double secondaryScore, double tieBreak) {
    }

    private long elapsedMs(long startNanoTime) {
        return (System.nanoTime() - startNanoTime) / 1_000_000L;
    }
}
