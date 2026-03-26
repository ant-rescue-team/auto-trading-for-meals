package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.integration.kis.client.KisDailyPriceClient;
import com.atm.integration.kis.client.KisMinutePriceClient;
import com.atm.integration.kis.dto.response.KisDailyPriceItem;
import com.atm.integration.kis.dto.response.KisMinutePriceItem;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.Comparator;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class MarketDataFetchService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final DateTimeFormatter MINUTE_TIME_FMT = DateTimeFormatter.ofPattern("HHmmss");
    private static final DateTimeFormatter MINUTE_TS_FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    private final KisDailyPriceClient kisDailyPriceClient;
    private final KisMinutePriceClient kisMinutePriceClient;
    private final MarketDataBatchSaver marketDataBatchSaver;
    private final CandleRepository candleRepository;
    private final SymbolRepository symbolRepository;
    @Value("${app.market-data.fetch.recent-daily-trading-days}")
    private int recentDailyTradingDays;
    @Value("${app.market-data.fetch.recent-minute-trading-days}")
    private int recentMinuteTradingDays;

    @Async
    public void fetchAll(String begin, String end, Long startId) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        log.info("[MarketDataFetchService] fetchAll start: {} ~ {}, startId={}", begin, end, safeStartId);

        LocalDate fromDate = LocalDate.parse(begin, DATE_FMT);
        LocalDate toDate = LocalDate.parse(end, DATE_FMT);

        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);
        log.info("[MarketDataFetchService] target symbols count={} (ordered by id asc)", symbols.size());

        int totalDaily = 0;
        int totalWeekly = 0;
        int totalMonthly = 0;

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                FetchCounts counts = fetchBySymbol(symbol, fromDate, toDate);
                totalDaily += counts.daily();
                totalWeekly += counts.weekly();
                totalMonthly += counts.monthly();

                log.debug("[MarketDataFetchService] ({}/{}) id={} code={} saved daily={} weekly={} monthly={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(),
                        counts.daily(), counts.weekly(), counts.monthly());
            } catch (Exception e) {
                log.error("[MarketDataFetchService] ({}/{}) id={} code={} failed: {}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), e.getMessage(), e);
            }
        }

        log.info("[MarketDataFetchService] fetchAll done. symbols={} daily={} weekly={} monthly={}",
                symbols.size(), totalDaily, totalWeekly, totalMonthly);
    }

    @Async
    public void fetchRecentDailyAllAndAggregate(Long startId) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);

        log.info("[MarketDataFetchService] fetchRecentDailyAllAndAggregate start. startId={} symbols={}",
                safeStartId, symbols.size());

        int totalDaily = 0;
        int totalWeekly = 0;
        int totalMonthly = 0;

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                DailyFetchResult dailyResult = fetchAndSaveRecentDaily(symbol, Math.max(1, recentDailyTradingDays));

                int weeklySaved = 0;
                int monthlySaved = 0;
                if (dailyResult.hasData()) {
                    AggregateCounts aggregateCounts =
                            aggregateWeeklyMonthlyFromDaily(symbol.getId(), dailyResult.fromDate(), dailyResult.toDate());
                    weeklySaved = aggregateCounts.weekly();
                    monthlySaved = aggregateCounts.monthly();
                }

                totalDaily += dailyResult.saved();
                totalWeekly += weeklySaved;
                totalMonthly += monthlySaved;

                log.debug("[MarketDataFetchService] ({}/{}) id={} code={} recentDailySaved={} weeklyRebuilt={} monthlyRebuilt={} range={}~{}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(),
                        dailyResult.saved(), weeklySaved, monthlySaved,
                        dailyResult.fromDate(), dailyResult.toDate());
            } catch (Exception e) {
                log.error("[MarketDataFetchService] ({}/{}) daily+aggregate failed id={} code={} message={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), e.getMessage(), e);
            }
        }

        log.info("[MarketDataFetchService] fetchRecentDailyAllAndAggregate done. symbols={} dailySaved={} weeklyRebuilt={} monthlyRebuilt={}",
                symbols.size(), totalDaily, totalWeekly, totalMonthly);
    }

    @Async
    public void fetchRecentMinuteAll(Long startId) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);

        log.info("[MarketDataFetchService] fetchRecentMinuteAll start. startId={} symbols={}",
                safeStartId, symbols.size());

        int totalSaved = 0;
        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                int saved = fetchAndSaveRecentMinute(
                        symbol,
                        resolveToTradingDay(LocalDate.now(KST)),
                        Math.max(1, recentMinuteTradingDays));
                totalSaved += saved;
                log.debug("[MarketDataFetchService] ({}/{}) minute saved id={} code={} count={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), saved);
            } catch (Exception e) {
                log.error("[MarketDataFetchService] ({}/{}) minute fetch failed id={} code={} message={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), e.getMessage(), e);
            }
        }

        log.info("[MarketDataFetchService] fetchRecentMinuteAll done. symbols={} saved={}",
                symbols.size(), totalSaved);
    }

    public boolean isDailyAndMinuteCollectedForDate(Long startId, LocalDate tradingDate) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        long activeSymbols = symbolRepository.findActiveSymbolsByStartId(safeStartId).size();
        if (activeSymbols == 0) {
            return true;
        }

        Instant fromInclusive = tradingDate.atStartOfDay(KST).toInstant();
        Instant toExclusive = tradingDate.plusDays(1).atStartOfDay(KST).toInstant();

        long dailySymbols = candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                CandleTimeframe.D,
                fromInclusive,
                toExclusive);
        long minuteSymbols = candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                CandleTimeframe.MIN,
                fromInclusive,
                toExclusive);

        return dailySymbols >= activeSymbols && minuteSymbols >= activeSymbols;
    }

    public void fetchDailyAllAndAggregateByDate(Long startId, LocalDate tradingDate) {
        fetchDailyAllAndAggregateRecentTradingDays(startId, tradingDate, 1);
    }

    public void fetchDailyAllAndAggregateRecentTradingDays(Long startId, LocalDate anchorTradingDate, int tradingDays) {
        int safeTradingDays = Math.max(1, tradingDays);
        LocalDate safeAnchor = resolveToTradingDay(anchorTradingDate == null ? LocalDate.now(KST) : anchorTradingDate);
        List<LocalDate> targetDays = resolveRecentTradingDays(safeAnchor, safeTradingDays);
        LocalDate fromDate = targetDays.get(0);
        LocalDate toDate = targetDays.get(targetDays.size() - 1);

        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);

        log.info("[MarketDataFetchService] fetchDailyAllAndAggregateRecentTradingDays start. anchorTradingDate={} tradingDays={} range={}~{} startId={} symbols={}",
                safeAnchor, safeTradingDays, fromDate, toDate, safeStartId, symbols.size());

        int totalDaily = 0;
        int totalWeekly = 0;
        int totalMonthly = 0;

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                int dailySaved = fetchAndSaveByPeriod(
                        symbol.getId(),
                        symbol.getCode(),
                        fromDate,
                        toDate,
                        CandleTimeframe.D,
                        "D");

                int weeklySaved = 0;
                int monthlySaved = 0;
                if (dailySaved > 0) {
                    AggregateCounts aggregateCounts =
                            aggregateWeeklyMonthlyFromDaily(symbol.getId(), fromDate, toDate);
                    weeklySaved = aggregateCounts.weekly();
                    monthlySaved = aggregateCounts.monthly();
                }

                totalDaily += dailySaved;
                totalWeekly += weeklySaved;
                totalMonthly += monthlySaved;

                log.debug("[MarketDataFetchService] ({}/{}) id={} code={} range={}~{} dailySaved={} weeklyRebuilt={} monthlyRebuilt={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(),
                        fromDate, toDate, dailySaved, weeklySaved, monthlySaved);
            } catch (Exception e) {
                log.error("[MarketDataFetchService] ({}/{}) daily+aggregate recent failed id={} code={} range={}~{} message={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), fromDate, toDate, e.getMessage(), e);
            }
        }

        log.info("[MarketDataFetchService] fetchDailyAllAndAggregateRecentTradingDays done. anchorTradingDate={} tradingDays={} symbols={} dailySaved={} weeklyRebuilt={} monthlyRebuilt={}",
                safeAnchor, safeTradingDays, symbols.size(), totalDaily, totalWeekly, totalMonthly);
    }

    public void fetchMinuteAllByDate(Long startId, LocalDate tradingDate) {
        fetchMinuteAllRecentTradingDays(startId, tradingDate, 1);
    }

    public void fetchMinuteAllRecentTradingDays(Long startId, LocalDate anchorTradingDate, int tradingDays) {
        int safeTradingDays = Math.max(1, tradingDays);
        LocalDate safeAnchor = resolveToTradingDay(anchorTradingDate == null ? LocalDate.now(KST) : anchorTradingDate);
        List<LocalDate> targetDays = resolveRecentTradingDays(safeAnchor, safeTradingDays);

        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);

        log.info("[MarketDataFetchService] fetchMinuteAllRecentTradingDays start. anchorTradingDate={} tradingDays={} targetDays={} startId={} symbols={}",
                safeAnchor, safeTradingDays, targetDays, safeStartId, symbols.size());

        int totalSaved = 0;
        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                int symbolSaved = 0;
                for (LocalDate targetDay : targetDays) {
                    symbolSaved += fetchAndSaveMinuteByDate(symbol.getId(), symbol.getCode(), targetDay);
                }
                totalSaved += symbolSaved;
                log.debug("[MarketDataFetchService] ({}/{}) minute recent saved id={} code={} targetDays={} count={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), targetDays, symbolSaved);
            } catch (Exception e) {
                log.error("[MarketDataFetchService] ({}/{}) minute recent fetch failed id={} code={} targetDays={} message={}",
                        i + 1, symbols.size(), symbol.getId(), symbol.getCode(), targetDays, e.getMessage(), e);
            }
        }

        log.info("[MarketDataFetchService] fetchMinuteAllRecentTradingDays done. anchorTradingDate={} tradingDays={} symbols={} saved={}",
                safeAnchor, safeTradingDays, symbols.size(), totalSaved);
    }

    public int fetchRecentMinuteByCode(String code) {
        Symbol symbol = symbolRepository.findByCode(code)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + code));

        int saved = fetchAndSaveRecentMinute(
                symbol,
                resolveToTradingDay(LocalDate.now(KST)),
                Math.max(1, recentMinuteTradingDays));
        log.info("[MarketDataFetchService] minute by code done. code={} saved={}", code, saved);
        return saved;
    }

    public int fetchRecentMinuteBySymbolId(Long symbolId) {
        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));

        int saved = fetchAndSaveRecentMinute(
                symbol,
                resolveToTradingDay(LocalDate.now(KST)),
                Math.max(1, recentMinuteTradingDays));
        log.debug("[MarketDataFetchService] minute by symbolId done. symbolId={} code={} saved={}",
                symbolId, symbol.getCode(), saved);
        return saved;
    }

    public void fetchMissing(Long symbolId, LocalDate fromDate) {
        LocalDate yesterday = LocalDate.now(KST).minusDays(1);
        if (!fromDate.isBefore(yesterday) && !fromDate.isEqual(yesterday)) {
            return;
        }

        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));

        fetchAndSaveByPeriod(symbolId, symbol.getCode(), fromDate, yesterday, CandleTimeframe.D, "D");
    }

    public FetchCounts fetchBySymbolId(Long symbolId, LocalDate fromDate, LocalDate toDate) {
        if (fromDate.isAfter(toDate)) {
            throw new IllegalArgumentException("fromDate must be before or equal to toDate");
        }

        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));

        FetchCounts counts = fetchBySymbol(symbol, fromDate, toDate);
        log.debug("[MarketDataFetchService] symbolId={} code={} saved daily={} weekly={} monthly={}",
                symbolId, symbol.getCode(), counts.daily(), counts.weekly(), counts.monthly());
        return counts;
    }

    public FetchCounts fetchByCode(String code, LocalDate fromDate, LocalDate toDate) {
        if (fromDate.isAfter(toDate)) {
            throw new IllegalArgumentException("fromDate must be before or equal to toDate");
        }

        Symbol symbol = symbolRepository.findByCode(code)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + code));

        FetchCounts counts = fetchBySymbol(symbol, fromDate, toDate);
        log.info("[MarketDataFetchService] code={} saved daily={} weekly={} monthly={}",
                code, counts.daily(), counts.weekly(), counts.monthly());
        return counts;
    }

    public FetchCounts fetchByCode(String code) {
        LocalDate toDate = LocalDate.now(KST);
        LocalDate fromDate = toDate.minusYears(2);
        return fetchByCode(code, fromDate, toDate);
    }

    public record FetchCounts(int daily, int weekly, int monthly) {
    }

    private record AggregateCounts(int weekly, int monthly) {
    }

    private record DailyFetchResult(int saved, LocalDate fromDate, LocalDate toDate) {
        static DailyFetchResult empty() {
            return new DailyFetchResult(0, null, null);
        }

        boolean hasData() {
            return saved > 0 && fromDate != null && toDate != null;
        }
    }

    private FetchCounts fetchBySymbol(Symbol symbol, LocalDate fromDate, LocalDate toDate) {
        int daily = fetchAndSaveByPeriod(symbol.getId(), symbol.getCode(), fromDate, toDate, CandleTimeframe.D, "D");
        int weekly = fetchAndSaveByPeriod(symbol.getId(), symbol.getCode(), fromDate, toDate, CandleTimeframe.W, "W");
        int monthly = fetchAndSaveByPeriod(symbol.getId(), symbol.getCode(), fromDate, toDate, CandleTimeframe.M, "M");
        return new FetchCounts(daily, weekly, monthly);
    }

    private DailyFetchResult fetchAndSaveRecentDaily(Symbol symbol, int tradingDays) {
        LocalDate today = LocalDate.now(KST);
        LocalDate queryFrom = today.minusDays(21);

        List<KisDailyPriceItem> items = kisDailyPriceClient.getPrices(
                symbol.getCode(),
                queryFrom.format(DATE_FMT),
                today.format(DATE_FMT),
                "D");

        if (items.isEmpty()) {
            return DailyFetchResult.empty();
        }

        List<KisDailyPriceItem> validItems = new ArrayList<>();
        for (KisDailyPriceItem item : items) {
            if (!isValidDate(item.getStckBsopDate()) || !isValidNumber(item.getStckClpr())) {
                continue;
            }
            validItems.add(item);
        }

        if (validItems.isEmpty()) {
            return DailyFetchResult.empty();
        }

        validItems.sort(Comparator.comparing(
                (KisDailyPriceItem item) -> LocalDate.parse(item.getStckBsopDate(), DATE_FMT)).reversed());

        Map<LocalDate, KisDailyPriceItem> latestByDateDesc = new LinkedHashMap<>();
        for (KisDailyPriceItem item : validItems) {
            LocalDate tradeDate = LocalDate.parse(item.getStckBsopDate(), DATE_FMT);
            latestByDateDesc.putIfAbsent(tradeDate, item);
            if (latestByDateDesc.size() >= tradingDays) {
                break;
            }
        }

        if (latestByDateDesc.isEmpty()) {
            return DailyFetchResult.empty();
        }

        List<LocalDate> selectedDates = new ArrayList<>(latestByDateDesc.keySet());
        selectedDates.sort(Comparator.naturalOrder());

        List<Candle> candles = new ArrayList<>(selectedDates.size());
        for (LocalDate tradeDate : selectedDates) {
            KisDailyPriceItem item = latestByDateDesc.get(tradeDate);
            candles.add(Candle.builder()
                    .symbolId(symbol.getId())
                    .timeframe(CandleTimeframe.D)
                    .ts(tradeDate.atStartOfDay(KST).toInstant())
                    .open(parseDouble(item.getStckOprc()))
                    .high(parseDouble(item.getStckHgpr()))
                    .low(parseDouble(item.getStckLwpr()))
                    .close(parseDouble(item.getStckClpr()))
                    .adjClose(parseDouble(item.getStckClpr()))
                    .volume(parseDouble(item.getAcmlVol()))
                    .tradeValue(parseDouble(item.getAcmlTrPbmn()))
                    .build());
        }

        marketDataBatchSaver.saveAll(candles);
        return new DailyFetchResult(
                candles.size(),
                selectedDates.get(0),
                selectedDates.get(selectedDates.size() - 1));
    }

    private AggregateCounts aggregateWeeklyMonthlyFromDaily(Long symbolId, LocalDate fromDate, LocalDate toDate) {
        if (fromDate == null || toDate == null) {
            return new AggregateCounts(0, 0);
        }

        int weeklySaved = rebuildWeeklyFromDaily(symbolId, fromDate, toDate);
        int monthlySaved = rebuildMonthlyFromDaily(symbolId, fromDate, toDate);
        return new AggregateCounts(weeklySaved, monthlySaved);
    }

    private int rebuildWeeklyFromDaily(Long symbolId, LocalDate fromDate, LocalDate toDate) {
        LocalDate weeklyFrom = fromDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weeklyTo = toDate.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));

        List<Candle> dailyCandles = getDailyCandlesInRange(symbolId, weeklyFrom, weeklyTo);
        if (dailyCandles.isEmpty()) {
            return 0;
        }

        Map<LocalDate, List<Candle>> groupedByWeek = new LinkedHashMap<>();
        for (Candle daily : dailyCandles) {
            LocalDate tradeDate = daily.getTs().atZone(KST).toLocalDate();
            LocalDate weekStart = tradeDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            groupedByWeek.computeIfAbsent(weekStart, key -> new ArrayList<>()).add(daily);
        }

        List<Candle> weeklyCandles = new ArrayList<>(groupedByWeek.size());
        for (Map.Entry<LocalDate, List<Candle>> entry : groupedByWeek.entrySet()) {
            Candle aggregated = aggregateCandles(symbolId, CandleTimeframe.W, entry.getKey().atStartOfDay(KST).toInstant(),
                    entry.getValue());
            if (aggregated != null) {
                weeklyCandles.add(aggregated);
            }
        }

        if (weeklyCandles.isEmpty()) {
            return 0;
        }

        marketDataBatchSaver.saveAll(weeklyCandles);
        return weeklyCandles.size();
    }

    private int rebuildMonthlyFromDaily(Long symbolId, LocalDate fromDate, LocalDate toDate) {
        LocalDate monthlyFrom = fromDate.withDayOfMonth(1);
        LocalDate monthlyTo = toDate.withDayOfMonth(1).plusMonths(1).minusDays(1);

        List<Candle> dailyCandles = getDailyCandlesInRange(symbolId, monthlyFrom, monthlyTo);
        if (dailyCandles.isEmpty()) {
            return 0;
        }

        Map<YearMonth, List<Candle>> groupedByMonth = new LinkedHashMap<>();
        for (Candle daily : dailyCandles) {
            LocalDate tradeDate = daily.getTs().atZone(KST).toLocalDate();
            YearMonth yearMonth = YearMonth.from(tradeDate);
            groupedByMonth.computeIfAbsent(yearMonth, key -> new ArrayList<>()).add(daily);
        }

        List<Candle> monthlyCandles = new ArrayList<>(groupedByMonth.size());
        for (Map.Entry<YearMonth, List<Candle>> entry : groupedByMonth.entrySet()) {
            LocalDate monthStart = entry.getKey().atDay(1);
            Candle aggregated = aggregateCandles(symbolId, CandleTimeframe.M, monthStart.atStartOfDay(KST).toInstant(),
                    entry.getValue());
            if (aggregated != null) {
                monthlyCandles.add(aggregated);
            }
        }

        if (monthlyCandles.isEmpty()) {
            return 0;
        }

        marketDataBatchSaver.saveAll(monthlyCandles);
        return monthlyCandles.size();
    }

    private List<Candle> getDailyCandlesInRange(Long symbolId, LocalDate fromDate, LocalDate toDate) {
        return candleRepository.findBySymbolIdAndTimeframeAndTsBetweenOrderByTsAsc(
                symbolId,
                CandleTimeframe.D,
                fromDate.atStartOfDay(KST).toInstant(),
                toDate.atStartOfDay(KST).toInstant());
    }

    private Candle aggregateCandles(Long symbolId, CandleTimeframe timeframe, Instant ts, List<Candle> source) {
        if (source == null || source.isEmpty()) {
            return null;
        }

        Candle first = source.get(0);
        Candle last = source.get(source.size() - 1);

        double high = first.getHigh();
        double low = first.getLow();
        double volume = 0.0;
        double tradeValue = 0.0;

        for (Candle candle : source) {
            high = Math.max(high, candle.getHigh());
            low = Math.min(low, candle.getLow());
            volume += candle.getVolume() == null ? 0.0 : candle.getVolume();
            tradeValue += candle.getTradeValue() == null ? 0.0 : candle.getTradeValue();
        }

        return Candle.builder()
                .symbolId(symbolId)
                .timeframe(timeframe)
                .ts(ts)
                .open(first.getOpen())
                .high(high)
                .low(low)
                .close(last.getClose())
                .adjClose(last.getAdjClose() == null ? last.getClose() : last.getAdjClose())
                .volume(volume)
                .tradeValue(tradeValue)
                .build();
    }

    private LocalDate resolveToTradingDay(LocalDate date) {
        LocalDate cursor = date;
        while (cursor.getDayOfWeek() == DayOfWeek.SATURDAY || cursor.getDayOfWeek() == DayOfWeek.SUNDAY) {
            cursor = cursor.minusDays(1);
        }
        return cursor;
    }

    private List<LocalDate> resolveRecentTradingDays(LocalDate anchorTradingDate, int tradingDays) {
        List<LocalDate> days = new ArrayList<>();
        LocalDate cursor = resolveToTradingDay(anchorTradingDate);
        while (days.size() < tradingDays) {
            DayOfWeek dayOfWeek = cursor.getDayOfWeek();
            if (dayOfWeek != DayOfWeek.SATURDAY && dayOfWeek != DayOfWeek.SUNDAY) {
                days.add(0, cursor);
            }
            cursor = cursor.minusDays(1);
        }
        return days;
    }

    private int fetchAndSaveRecentMinute(Symbol symbol, LocalDate anchorTradingDate, int tradingDays) {
        LocalDate cursor = resolveToTradingDay(anchorTradingDate);
        int targetTradingDays = Math.max(1, tradingDays);
        int maxScannedDays = Math.max(21, targetTradingDays * 7);
        int scannedDays = 0;
        int collectedTradingDays = 0;
        int totalSaved = 0;

        while (collectedTradingDays < targetTradingDays && scannedDays < maxScannedDays) {
            DayOfWeek dayOfWeek = cursor.getDayOfWeek();
            if (dayOfWeek != DayOfWeek.SATURDAY && dayOfWeek != DayOfWeek.SUNDAY) {
                int saved = fetchAndSaveMinuteByDate(symbol.getId(), symbol.getCode(), cursor);
                if (saved > 0) {
                    totalSaved += saved;
                    collectedTradingDays++;
                }
            }
            cursor = cursor.minusDays(1);
            scannedDays++;
        }

        log.debug("[MarketDataFetchService] minute recent done. id={} code={} anchorTradingDate={} targetTradingDays={} collectedTradingDays={} saved={}",
                symbol.getId(), symbol.getCode(), anchorTradingDate, targetTradingDays, collectedTradingDays, totalSaved);

        return totalSaved;
    }

    private int fetchAndSaveMinuteByDate(Long symbolId, String stockCode, LocalDate date) {
        List<KisMinutePriceItem> minuteItems = kisMinutePriceClient.getDailyMinutePrices(stockCode, date.format(DATE_FMT));
        if (minuteItems.isEmpty()) {
            return 0;
        }

        Map<String, Candle> deduped = new LinkedHashMap<>();
        for (KisMinutePriceItem item : minuteItems) {
            if (!isValidDate(item.getStckBsopDate())) {
                continue;
            }

            String normalizedTime = normalizeTime(item.getStckCntgHour());
            if (normalizedTime == null) {
                continue;
            }

            Double close = parseNullablePositive(item.getStckPrpr());
            if (close == null) {
                continue;
            }
            Instant ts = toMinuteTs(item.getStckBsopDate(), normalizedTime);
            if (ts == null) {
                continue;
            }

            Double rawOpen = parseNullablePositive(item.getStckOprc());
            Double rawHigh = parseNullablePositive(item.getStckHgpr());
            Double rawLow = parseNullablePositive(item.getStckLwpr());
            double open = rawOpen != null ? rawOpen : close;
            double high = rawHigh != null ? rawHigh : Math.max(open, close);
            double low = rawLow != null ? rawLow : Math.min(open, close);

            double upperBound = Math.max(open, close);
            double lowerBound = Math.min(open, close);
            if (high < upperBound) {
                high = upperBound;
            }
            if (low > lowerBound) {
                low = lowerBound;
            }
            if (high < low) {
                high = upperBound;
                low = lowerBound;
            }

            Candle candle = Candle.builder()
                    .symbolId(symbolId)
                    .timeframe(CandleTimeframe.MIN)
                    .ts(ts)
                    .open(open)
                    .high(high)
                    .low(low)
                    .close(close)
                    .adjClose(close)
                    .volume(Math.max(0.0, parseDouble(item.getCntgVol())))
                    .tradeValue(Math.max(0.0, parseDouble(item.getAcmlTrPbmn())))
                    .build();

            deduped.put(item.getStckBsopDate() + normalizedTime, candle);
        }

        if (deduped.isEmpty()) {
            return 0;
        }

        List<Candle> candles = new ArrayList<>(deduped.values());
        marketDataBatchSaver.saveAll(candles);
        return candles.size();
    }

    private int fetchAndSaveByPeriod(
            Long symbolId,
            String stockCode,
            LocalDate fromDate,
            LocalDate toDate,
            CandleTimeframe timeframe,
            String periodCode) {

        int chunkDays = getChunkDays(periodCode);
        LocalDate cursor = fromDate;
        List<KisDailyPriceItem> mergedItems = new ArrayList<>();

        while (!cursor.isAfter(toDate)) {
            LocalDate chunkEnd = cursor.plusDays(chunkDays - 1L);
            if (chunkEnd.isAfter(toDate)) {
                chunkEnd = toDate;
            }

            List<KisDailyPriceItem> chunkItems = kisDailyPriceClient.getPrices(
                    stockCode,
                    cursor.format(DATE_FMT),
                    chunkEnd.format(DATE_FMT),
                    periodCode);
            mergedItems.addAll(chunkItems);
            cursor = chunkEnd.plusDays(1);
        }

        if (mergedItems.isEmpty()) {
            log.warn("[MarketDataFetchService] empty response code={} timeframe={} range={}~{}",
                    stockCode, timeframe, fromDate, toDate);
            return 0;
        }

        Map<String, Candle> deduped = new LinkedHashMap<>();
        for (KisDailyPriceItem item : mergedItems) {
            if (!isValidDate(item.getStckBsopDate()) || !isValidNumber(item.getStckClpr())) {
                continue;
            }

            Candle candle = Candle.builder()
                    .symbolId(symbolId)
                    .timeframe(timeframe)
                    .ts(LocalDate.parse(item.getStckBsopDate(), DATE_FMT).atStartOfDay(KST).toInstant())
                    .open(parseDouble(item.getStckOprc()))
                    .high(parseDouble(item.getStckHgpr()))
                    .low(parseDouble(item.getStckLwpr()))
                    .close(parseDouble(item.getStckClpr()))
                    .adjClose(parseDouble(item.getStckClpr()))
                    .volume(parseDouble(item.getAcmlVol()))
                    .tradeValue(parseDouble(item.getAcmlTrPbmn()))
                    .build();

            deduped.put(item.getStckBsopDate(), candle);
        }

        List<Candle> candles = new ArrayList<>(deduped.values());
        if (candles.isEmpty()) {
            return 0;
        }

        marketDataBatchSaver.saveAll(candles);
        return candles.size();
    }

    private int getChunkDays(String periodCode) {
        return switch (periodCode) {
            case "D" -> 90;
            case "W" -> 680;
            case "M" -> 2800;
            default -> 90;
        };
    }

    private boolean isValidDate(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        try {
            LocalDate.parse(value, DATE_FMT);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean isValidTime(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        try {
            LocalTime.parse(value, MINUTE_TIME_FMT);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private String normalizeTime(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        String digits = value.replaceAll("[^0-9]", "");
        if (digits.isBlank()) {
            return null;
        }
        if (digits.length() > 6) {
            digits = digits.substring(0, 6);
        } else if (digits.length() < 6) {
            digits = String.format("%6s", digits).replace(' ', '0');
        }

        return isValidTime(digits) ? digits : null;
    }

    private Instant toMinuteTs(String date, String hhmmss) {
        try {
            LocalDateTime dateTime = LocalDateTime.parse(date + hhmmss, MINUTE_TS_FMT);
            return dateTime.atZone(KST).toInstant();
        } catch (Exception e) {
            return null;
        }
    }

    private boolean isValidNumber(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        try {
            Double.parseDouble(value.replace(",", ""));
            return true;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private Double parseDouble(String value) {
        if (value == null || value.isBlank()) {
            return 0.0;
        }
        try {
            return Double.parseDouble(value.replace(",", ""));
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }

    private Double parseNullablePositive(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            double parsed = Double.parseDouble(value.replace(",", ""));
            return parsed > 0 ? parsed : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
