package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.entity.FundamentalsAnnual;
import com.atm.domain.marketdata.entity.SymbolQuoteLast;
import com.atm.domain.marketdata.repository.FundamentalsAnnualRepository;
import com.atm.domain.marketdata.repository.SymbolQuoteLastRepository;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.integration.kis.client.KisCurrentPriceClient;
import com.atm.integration.kis.client.KisDailyPriceClient;
import com.atm.integration.kis.dto.response.KisCurrentPriceResponse;
import com.atm.integration.kis.dto.response.KisDailyPriceItem;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class MarketDataFundamentalSyncService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final LocalDate HISTORY_FROM_DATE = LocalDate.of(2013, 1, 1);
    private static final BigDecimal HUNDRED_MILLION = BigDecimal.valueOf(100_000_000L);
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private static final String UPSERT_SYMBOL_QUOTE_SQL = """
            INSERT INTO symbol_quote_last (
                symbol_id, shares_outstanding, as_of_ts, last, prev_close, open, high, low, volume,
                change, change_pct, market_cap, per, pbr, eps, foreign_ownership_pct, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (symbol_id) DO UPDATE SET
                shares_outstanding = EXCLUDED.shares_outstanding,
                as_of_ts = EXCLUDED.as_of_ts,
                last = EXCLUDED.last,
                prev_close = EXCLUDED.prev_close,
                open = EXCLUDED.open,
                high = EXCLUDED.high,
                low = EXCLUDED.low,
                volume = EXCLUDED.volume,
                change = EXCLUDED.change,
                change_pct = EXCLUDED.change_pct,
                market_cap = EXCLUDED.market_cap,
                per = EXCLUDED.per,
                pbr = EXCLUDED.pbr,
                eps = EXCLUDED.eps,
                foreign_ownership_pct = EXCLUDED.foreign_ownership_pct,
                updated_at = EXCLUDED.updated_at
            """;

    private static final String UPSERT_FUNDAMENTAL_SNAPSHOT_SQL = """
            INSERT INTO fundamental_snapshots_daily (
                symbol_id, trade_date, eps_ttm, bps, per_ttm, pbr, psr_ttm,
                dividend_yield_pct, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (symbol_id, trade_date) DO UPDATE SET
                eps_ttm = EXCLUDED.eps_ttm,
                bps = EXCLUDED.bps,
                per_ttm = EXCLUDED.per_ttm,
                pbr = EXCLUDED.pbr,
                psr_ttm = EXCLUDED.psr_ttm,
                dividend_yield_pct = EXCLUDED.dividend_yield_pct,
                updated_at = EXCLUDED.updated_at
            """;

    private final SymbolRepository symbolRepository;
    private final FundamentalsAnnualRepository fundamentalsAnnualRepository;
    private final SymbolQuoteLastRepository symbolQuoteLastRepository;
    private final KisCurrentPriceClient kisCurrentPriceClient;
    private final KisDailyPriceClient kisDailyPriceClient;
    private final JdbcTemplate jdbcTemplate;

    public IndicatorSyncResult syncForActiveSymbols(Long startId, LocalDate tradeDate) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        LocalDate safeTradeDate = tradeDate == null ? LocalDate.now(KST) : tradeDate;

        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);
        return sync(symbols, safeTradeDate, "startId=" + safeStartId);
    }

    public IndicatorSyncResult syncForSingleCode(String code, LocalDate tradeDate) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("code is required");
        }
        LocalDate safeTradeDate = tradeDate == null ? LocalDate.now(KST) : tradeDate;
        Symbol symbol = symbolRepository.findByCode(code.trim())
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + code));
        return sync(List.of(symbol), safeTradeDate, "code=" + symbol.getCode());
    }

    public IndicatorSyncResult syncForSingleSymbolId(Long symbolId, LocalDate tradeDate) {
        if (symbolId == null || symbolId <= 0) {
            throw new IllegalArgumentException("symbolId is required");
        }
        LocalDate safeTradeDate = tradeDate == null ? LocalDate.now(KST) : tradeDate;
        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));
        return sync(List.of(symbol), safeTradeDate, "symbolId=" + symbolId);
    }

    public IndicatorHistorySyncResult collectTwoYearsForActiveSymbols(Long startId, LocalDate anchorDate) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        LocalDate safeAnchorDate = anchorDate == null ? LocalDate.now(KST) : anchorDate;
        LocalDate fromDate = resolveHistoryFromDate(safeAnchorDate);

        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);
        return collectSnapshots(symbols, fromDate, safeAnchorDate, "startId=" + safeStartId);
    }

    public IndicatorHistorySyncResult collectTwoYearsForSingleCode(String code, LocalDate anchorDate) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("code is required");
        }
        LocalDate safeAnchorDate = anchorDate == null ? LocalDate.now(KST) : anchorDate;
        LocalDate fromDate = resolveHistoryFromDate(safeAnchorDate);
        Symbol symbol = symbolRepository.findByCode(code.trim())
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + code));
        return collectSnapshots(List.of(symbol), fromDate, safeAnchorDate, "code=" + symbol.getCode());
    }

    public IndicatorHistorySyncResult collectTwoYearsForSingleSymbolId(Long symbolId, LocalDate anchorDate) {
        if (symbolId == null || symbolId <= 0) {
            throw new IllegalArgumentException("symbolId is required");
        }
        LocalDate safeAnchorDate = anchorDate == null ? LocalDate.now(KST) : anchorDate;
        LocalDate fromDate = resolveHistoryFromDate(safeAnchorDate);
        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));
        return collectSnapshots(List.of(symbol), fromDate, safeAnchorDate, "symbolId=" + symbolId);
    }

    public IndicatorHistorySyncResult collectOneYearForSingleSymbolId(Long symbolId, LocalDate anchorDate) {
        if (symbolId == null || symbolId <= 0) {
            throw new IllegalArgumentException("symbolId is required");
        }
        LocalDate safeAnchorDate = anchorDate == null ? LocalDate.now(KST) : anchorDate;
        LocalDate fromDate = resolveHistoryFromDateForYears(safeAnchorDate, 1);
        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));
        return collectSnapshots(List.of(symbol), fromDate, safeAnchorDate, "symbolId=" + symbolId + " lookbackYears=1");
    }

    private IndicatorSyncResult sync(List<Symbol> symbols, LocalDate tradeDate, String context) {
        int quoteUpserts = 0;
        int snapshotUpserts = 0;
        int statusUpdates = 0;
        int skipped = 0;
        int failed = 0;

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                KisCurrentPriceResponse response = kisCurrentPriceClient.getCurrentPrice(symbol.getCode());
                KisCurrentPriceResponse.Output output = response == null ? null : response.getOutput();
                if (output == null || parseDecimal(output.getStckPrpr()) == null) {
                    skipped++;
                    log.warn("[MarketDataFundamentalSync] skip quote. id={} code={} output is empty", symbol.getId(), symbol.getCode());
                    continue;
                }

                Instant now = Instant.now();
                upsertSymbolQuote(symbol.getId(), output, now);
                quoteUpserts++;

                FundamentalsAnnual annual = fundamentalsAnnualRepository
                        .findTopByIdSymbolIdAndIdIsEstimateFalseOrderByIdFiscalYearDesc(symbol.getId())
                        .orElse(null);

                upsertSnapshot(symbol.getId(), tradeDate, output, annual, now);
                snapshotUpserts++;

                boolean isAdministrativeIssue = parseAdministrativeIssue(output.getMangIssuClsCode());
                boolean isTradingHalted = parseYesNo(output.getTempStopYn());
                statusUpdates += symbolRepository.updateStatusFlags(symbol.getId(), isAdministrativeIssue, isTradingHalted);

                if ((i + 1) % 100 == 0 || i == symbols.size() - 1) {
                    log.info("[MarketDataFundamentalSync] progress {}/{} ({})", i + 1, symbols.size(), context);
                }
            } catch (Exception e) {
                failed++;
                log.warn("[MarketDataFundamentalSync] failed. id={} code={} message={}",
                        symbol.getId(), symbol.getCode(), e.getMessage());
            }
        }

        log.info("[MarketDataFundamentalSync] done. context={} tradeDate={} target={} quoteUpserts={} snapshotUpserts={} statusUpdates={} skipped={} failed={}",
                context, tradeDate, symbols.size(), quoteUpserts, snapshotUpserts, statusUpdates, skipped, failed);

        return new IndicatorSyncResult(
                tradeDate.toString(),
                symbols.size(),
                quoteUpserts,
                snapshotUpserts,
                statusUpdates,
                skipped,
                failed);
    }

    private IndicatorHistorySyncResult collectSnapshots(
            List<Symbol> symbols,
            LocalDate fromDate,
            LocalDate toDate,
            String context) {
        int symbolsWithRows = 0;
        int snapshotRows = 0;
        int skipped = 0;
        int failed = 0;

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                List<KisDailyPriceItem> historyItems = fetchDailyHistoryFromKis(symbol.getCode(), fromDate, toDate);
                if (historyItems.isEmpty()) {
                    skipped++;
                    continue;
                }

                List<FundamentalsAnnual> annuals = fundamentalsAnnualRepository.findBySymbolIdAndYearRange(
                        symbol.getId(), fromDate.getYear() - 3, toDate.getYear());
                Map<Integer, FundamentalsAnnual> annualByYear = new HashMap<>();
                for (FundamentalsAnnual annual : annuals) {
                    annualByYear.put(annual.getId().getFiscalYear(), annual);
                }

                SymbolQuoteLast lastQuote = symbolQuoteLastRepository.findById(symbol.getId()).orElse(null);
                BigDecimal sharesOutstanding = lastQuote != null && lastQuote.getSharesOutstanding() != null
                        ? BigDecimal.valueOf(lastQuote.getSharesOutstanding())
                        : null;

                Instant now = Instant.now();
                List<Object[]> batchArgs = new ArrayList<>();
                for (KisDailyPriceItem item : historyItems) {
                    if (!isValidDate(item.getStckBsopDate())) {
                        continue;
                    }
                    LocalDate tradeDate = LocalDate.parse(item.getStckBsopDate(), DATE_FMT);
                    BigDecimal last = parseDecimal(item.getStckClpr());
                    if (last == null) {
                        continue;
                    }
                    FundamentalsAnnual annual = resolveAnnualForSnapshotYear(annualByYear, tradeDate.getYear() - 1);

                    BigDecimal epsTtm = annual != null ? annual.getEps() : null;
                    BigDecimal bps = annual != null ? annual.getBps() : null;
                    BigDecimal perTtm = safeDiv(last, epsTtm);
                    BigDecimal pbr = safeDiv(last, bps);
                    BigDecimal psrTtm = safeDiv(last, annual != null ? annual.getSps() : null);
                    BigDecimal dividendYieldPct = resolveDividendYieldPct(annual, last);

                    batchArgs.add(new Object[] {
                            symbol.getId(),
                            Date.valueOf(tradeDate),
                            epsTtm,
                            bps,
                            perTtm,
                            pbr,
                            psrTtm,
                            dividendYieldPct,
                            Timestamp.from(now)
                    });
                }

                if (batchArgs.isEmpty()) {
                    skipped++;
                    continue;
                }

                jdbcTemplate.batchUpdate(UPSERT_FUNDAMENTAL_SNAPSHOT_SQL, batchArgs);
                symbolsWithRows++;
                snapshotRows += batchArgs.size();

                if ((i + 1) % 100 == 0 || i == symbols.size() - 1) {
                    log.info("[MarketDataFundamentalSync] collect-history progress {}/{} ({})", i + 1, symbols.size(), context);
                }
            } catch (Exception e) {
                failed++;
                log.warn("[MarketDataFundamentalSync] collect-history failed. id={} code={} message={}",
                        symbol.getId(), symbol.getCode(), e.getMessage());
            }
        }

        log.info("[MarketDataFundamentalSync] collect-history done. context={} from={} to={} target={} symbolsWithRows={} snapshotRows={} skipped={} failed={}",
                context, fromDate, toDate, symbols.size(), symbolsWithRows, snapshotRows, skipped, failed);

        return new IndicatorHistorySyncResult(
                fromDate.toString(),
                toDate.toString(),
                symbols.size(),
                symbolsWithRows,
                snapshotRows,
                skipped,
                failed);
    }

    private List<KisDailyPriceItem> fetchDailyHistoryFromKis(String symbolCode, LocalDate fromDate, LocalDate toDate) {
        LocalDate cursor = fromDate;
        List<KisDailyPriceItem> merged = new ArrayList<>();
        while (!cursor.isAfter(toDate)) {
            LocalDate chunkEnd = cursor.plusDays(89);
            if (chunkEnd.isAfter(toDate)) {
                chunkEnd = toDate;
            }
            List<KisDailyPriceItem> chunk = kisDailyPriceClient.getPrices(
                    symbolCode,
                    cursor.format(DATE_FMT),
                    chunkEnd.format(DATE_FMT),
                    "D");
            merged.addAll(chunk);
            cursor = chunkEnd.plusDays(1);
        }

        Map<String, KisDailyPriceItem> dedup = new LinkedHashMap<>();
        merged.stream()
                .filter(item -> item.getStckBsopDate() != null && !item.getStckBsopDate().isBlank())
                .sorted(Comparator.comparing(KisDailyPriceItem::getStckBsopDate))
                .forEach(item -> dedup.put(item.getStckBsopDate(), item));
        return new ArrayList<>(dedup.values());
    }

    private LocalDate resolveHistoryFromDate(LocalDate anchorDate) {
        if (anchorDate == null) {
            return HISTORY_FROM_DATE;
        }
        return anchorDate.isBefore(HISTORY_FROM_DATE) ? anchorDate : HISTORY_FROM_DATE;
    }

    private LocalDate resolveHistoryFromDateForYears(LocalDate anchorDate, int lookbackYears) {
        if (anchorDate == null) {
            return HISTORY_FROM_DATE;
        }
        int safeLookbackYears = Math.max(1, lookbackYears);
        LocalDate candidate = anchorDate.minusYears(safeLookbackYears);
        return candidate.isBefore(HISTORY_FROM_DATE) ? HISTORY_FROM_DATE : candidate;
    }

    private void upsertSymbolQuote(Long symbolId, KisCurrentPriceResponse.Output output, Instant now) {
        BigDecimal last = parseDecimal(output.getStckPrpr());
        BigDecimal prevClose = parseDecimal(output.getStckSdpr());
        BigDecimal open = parseDecimal(output.getStckOprc());
        BigDecimal high = parseDecimal(output.getStckHgpr());
        BigDecimal low = parseDecimal(output.getStckLwpr());
        Long volume = parseLong(output.getAcmlVol());
        BigDecimal change = parseDecimal(output.getPrdyVrss());
        BigDecimal changePct = parseDecimal(output.getPrdyCtrt());
        BigDecimal marketCap = parseMarketCap(output.getHtsAvls());
        BigDecimal per = parseDecimal(output.getPer());
        BigDecimal pbr = parseDecimal(output.getPbr());
        BigDecimal eps = parseDecimal(output.getEps());
        BigDecimal foreignOwnershipPct = parseDecimal(output.getHtsFrgnEhrt());
        Long sharesOutstanding = parseLong(output.getLstnStcn());

        jdbcTemplate.update(
                UPSERT_SYMBOL_QUOTE_SQL,
                symbolId,
                sharesOutstanding,
                Timestamp.from(now),
                last,
                prevClose,
                open,
                high,
                low,
                volume,
                change,
                changePct,
                marketCap,
                per,
                pbr,
                eps,
                foreignOwnershipPct,
                Timestamp.from(now));
    }

    private void upsertSnapshot(
            Long symbolId,
            LocalDate tradeDate,
            KisCurrentPriceResponse.Output output,
            FundamentalsAnnual annual,
            Instant now) {

        BigDecimal last = parseDecimal(output.getStckPrpr());

        BigDecimal epsTtm = firstNonNull(parseDecimal(output.getEps()), annual != null ? annual.getEps() : null);
        BigDecimal bps = firstNonNull(parseDecimal(output.getBps()), annual != null ? annual.getBps() : null);

        BigDecimal perTtm = firstNonNull(parseDecimal(output.getPer()), safeDiv(last, epsTtm));
        BigDecimal pbr = firstNonNull(parseDecimal(output.getPbr()), safeDiv(last, bps));
        BigDecimal psrTtm = safeDiv(last, annual != null ? annual.getSps() : null);
        BigDecimal dividendYieldPct = resolveDividendYieldPct(annual, last);

        jdbcTemplate.update(
                UPSERT_FUNDAMENTAL_SNAPSHOT_SQL,
                symbolId,
                Date.valueOf(tradeDate),
                epsTtm,
                bps,
                perTtm,
                pbr,
                psrTtm,
                dividendYieldPct,
                Timestamp.from(now));
    }

    private boolean parseYesNo(String value) {
        return value != null && "Y".equalsIgnoreCase(value.trim());
    }

    private boolean parseAdministrativeIssue(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        String normalized = value.trim();
        return "Y".equalsIgnoreCase(normalized)
                || "1".equals(normalized)
                || "true".equalsIgnoreCase(normalized);
    }

    private BigDecimal parseDecimal(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.replace(",", "").trim();
        if (normalized.isEmpty() || "-".equals(normalized)) {
            return null;
        }
        try {
            return new BigDecimal(normalized);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Long parseLong(String value) {
        BigDecimal decimal = parseDecimal(value);
        if (decimal == null) {
            return null;
        }
        try {
            return decimal.longValueExact();
        } catch (ArithmeticException e) {
            return decimal.longValue();
        }
    }

    private BigDecimal parseMarketCap(String htsAvls) {
        BigDecimal value = parseDecimal(htsAvls);
        if (value == null) {
            return null;
        }
        return value.multiply(HUNDRED_MILLION);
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

    private FundamentalsAnnual resolveAnnualForSnapshotYear(Map<Integer, FundamentalsAnnual> annualByYear, int snapshotYear) {
        FundamentalsAnnual selected = null;
        int selectedYear = Integer.MIN_VALUE;
        for (Map.Entry<Integer, FundamentalsAnnual> entry : annualByYear.entrySet()) {
            int fiscalYear = entry.getKey();
            if (fiscalYear <= snapshotYear && fiscalYear > selectedYear) {
                selected = entry.getValue();
                selectedYear = fiscalYear;
            }
        }
        return selected;
    }

    private BigDecimal firstNonNull(BigDecimal first, BigDecimal second) {
        return first != null ? first : second;
    }

    private BigDecimal safeDiv(BigDecimal numerator, BigDecimal denominator) {
        if (numerator == null || denominator == null || denominator.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return numerator.divide(denominator, 4, RoundingMode.HALF_UP);
    }

    private BigDecimal safeDivPercent(BigDecimal numerator, BigDecimal denominator) {
        if (numerator == null || denominator == null || denominator.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return numerator.multiply(BigDecimal.valueOf(100))
                .divide(denominator, 3, RoundingMode.HALF_UP);
    }

    private BigDecimal resolveDividendYieldPct(FundamentalsAnnual annual, BigDecimal last) {
        if (annual == null) {
            return null;
        }
        if (annual.getDividendYieldPct() != null) {
            return annual.getDividendYieldPct();
        }
        return safeDivPercent(annual.getDps(), last);
    }

    public record IndicatorSyncResult(
            String tradeDate,
            int targetSymbols,
            int quoteUpserts,
            int snapshotUpserts,
            int statusUpdates,
            int skipped,
            int failed) {
    }

    public record IndicatorHistorySyncResult(
            String fromDate,
            String toDate,
            int targetSymbols,
            int symbolsWithRows,
            int snapshotRows,
            int skipped,
            int failed) {
    }

}
