package com.atm.domain.marketdata.service;

import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.integration.kis.client.KisFinanceStatementClient;
import com.atm.integration.opendart.client.OpenDartAnnualClient;
import com.atm.integration.opendart.config.OpenDartProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class MarketDataHalfFundamentalSyncService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final int HISTORY_FROM_YEAR = 2013;
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal ONE_MILLION = BigDecimal.valueOf(1_000_000);
    private static final short FIRST_HALF = 1;
    private static final short SECOND_HALF = 2;
    private static final String SOURCE_NAME = "KIS-FINANCE";

    private static final String UPSERT_HALF_SQL = """
            INSERT INTO fundamentals_half (
                symbol_id, fiscal_year, fiscal_half, is_estimate,
                eps, bps, sps,
                revenue, operating_income, net_income,
                total_assets, total_liabilities, total_equity, cash,
                dps, dividend_yield_pct, payout_ratio_pct,
                source, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (symbol_id, fiscal_year, fiscal_half, is_estimate) DO UPDATE SET
                eps = COALESCE(EXCLUDED.eps, fundamentals_half.eps),
                bps = COALESCE(EXCLUDED.bps, fundamentals_half.bps),
                sps = COALESCE(EXCLUDED.sps, fundamentals_half.sps),
                revenue = COALESCE(EXCLUDED.revenue, fundamentals_half.revenue),
                operating_income = COALESCE(EXCLUDED.operating_income, fundamentals_half.operating_income),
                net_income = COALESCE(EXCLUDED.net_income, fundamentals_half.net_income),
                total_assets = COALESCE(EXCLUDED.total_assets, fundamentals_half.total_assets),
                total_liabilities = COALESCE(EXCLUDED.total_liabilities, fundamentals_half.total_liabilities),
                total_equity = COALESCE(EXCLUDED.total_equity, fundamentals_half.total_equity),
                cash = COALESCE(EXCLUDED.cash, fundamentals_half.cash),
                dps = COALESCE(EXCLUDED.dps, fundamentals_half.dps),
                dividend_yield_pct = COALESCE(EXCLUDED.dividend_yield_pct, fundamentals_half.dividend_yield_pct),
                payout_ratio_pct = COALESCE(EXCLUDED.payout_ratio_pct, fundamentals_half.payout_ratio_pct),
                source = CASE
                    WHEN fundamentals_half.source IS NULL OR fundamentals_half.source = '' THEN EXCLUDED.source
                    WHEN POSITION(EXCLUDED.source IN fundamentals_half.source) > 0 THEN fundamentals_half.source
                    ELSE fundamentals_half.source || '+' || EXCLUDED.source
                END,
                updated_at = EXCLUDED.updated_at
            """;

    private final SymbolRepository symbolRepository;
    private final KisFinanceStatementClient kisFinanceStatementClient;
    private final OpenDartAnnualClient openDartAnnualClient;
    private final OpenDartProperties openDartProperties;
    private final JdbcTemplate jdbcTemplate;

    public HalfHistorySyncResult collectFiveYearsForActiveSymbols(Long startId, LocalDate anchorDate) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        int toYear = resolveAnchorYear(anchorDate);
        int fromYear = resolveFromYear(toYear);

        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);
        return collectHalfRows(symbols, fromYear, toYear, "startId=" + safeStartId);
    }

    public HalfHistorySyncResult collectFiveYearsForSingleSymbolId(Long symbolId, LocalDate anchorDate) {
        if (symbolId == null || symbolId <= 0) {
            throw new IllegalArgumentException("symbolId is required");
        }
        int toYear = resolveAnchorYear(anchorDate);
        int fromYear = resolveFromYear(toYear);

        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));
        return collectHalfRows(List.of(symbol), fromYear, toYear, "symbolId=" + symbolId);
    }

    private HalfHistorySyncResult collectHalfRows(
            List<Symbol> symbols,
            int fromYear,
            int toYear,
            String context) {
        boolean verboseApiLogging = symbols.size() == 1 && log.isDebugEnabled();
        int symbolsWithRows = 0;
        int halfRows = 0;
        int skipped = 0;
        int failed = 0;
        int apiCalls = 0;
        int remainingDartApiBudget = resolveDartApiBudget();
        boolean dartEnabled = openDartAnnualClient.isEnabled();

        if (dartEnabled) {
            log.info("[MarketDataHalfFundamentalSync] DART enrich enabled. context={} maxApiCallsPerRun={} verboseApiLogging={}",
                    context, remainingDartApiBudget, verboseApiLogging);
        } else {
            log.info("[MarketDataHalfFundamentalSync] DART enrich disabled. context={} propertyEnabled={} apiKeyPresent={} verboseApiLogging={}",
                    context,
                    openDartProperties.isEnabled(),
                    StringUtils.hasText(openDartProperties.getApiKey()),
                    verboseApiLogging);
        }

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                HalfBuildResult halfBuild = buildHalfRows(
                        symbol.getId(),
                        symbol.getCode(),
                        fromYear,
                        toYear,
                        remainingDartApiBudget,
                        verboseApiLogging);
                apiCalls += halfBuild.apiCalls();
                remainingDartApiBudget = Math.max(0, remainingDartApiBudget - halfBuild.dartApiCalls());
                if (halfBuild.rows().isEmpty()) {
                    skipped++;
                    continue;
                }

                jdbcTemplate.batchUpdate(UPSERT_HALF_SQL, halfBuild.rows());
                symbolsWithRows++;
                halfRows += halfBuild.rows().size();

                if ((i + 1) % 100 == 0 || i == symbols.size() - 1) {
                    log.info("[MarketDataHalfFundamentalSync] progress {}/{} ({})", i + 1, symbols.size(), context);
                }
            } catch (Exception e) {
                failed++;
                log.warn("[MarketDataHalfFundamentalSync] failed. id={} code={} message={}",
                        symbol.getId(), symbol.getCode(), e.getMessage());
            }
        }

        log.info("[MarketDataHalfFundamentalSync] done. context={} fromYear={} toYear={} target={} symbolsWithRows={} halfRows={} skipped={} failed={} apiCalls={}",
                context, fromYear, toYear, symbols.size(), symbolsWithRows, halfRows, skipped, failed, apiCalls);

        return new HalfHistorySyncResult(
                fromYear,
                toYear,
                symbols.size(),
                symbolsWithRows,
                halfRows,
                skipped,
                failed,
                apiCalls);
    }

    private HalfBuildResult buildHalfRows(
            Long symbolId,
            String code,
            int fromYear,
            int toYear,
            int remainingDartApiBudget,
            boolean verboseApiLogging) {
        Map<HalfKey, HalfAccumulator> halfByKey = new LinkedHashMap<>();
        for (int year = fromYear; year <= toYear; year++) {
            halfByKey.put(new HalfKey(year, FIRST_HALF), new HalfAccumulator());
            halfByKey.put(new HalfKey(year, SECOND_HALF), new HalfAccumulator());
        }

        int apiCalls = 0;
        int dartApiCalls = mergeFromOpenDartIfRequired(
                code,
                fromYear,
                toYear,
                halfByKey,
                remainingDartApiBudget,
                verboseApiLogging);
        apiCalls += dartApiCalls;
        logSourceSnapshotByHalf("DART", code, fromYear, toYear, halfByKey, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows financialRatio =
                kisFinanceStatementClient.fetchQuarterlyFinancialRatio(code, verboseApiLogging);
        apiCalls += financialRatio.apiCalls();
        mergeFinancialRatio(halfByKey, financialRatio.rows());
        logSourceSnapshotByHalf("KIS_FINANCIAL_RATIO", code, fromYear, toYear, halfByKey, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows incomeStatement =
                kisFinanceStatementClient.fetchQuarterlyIncomeStatement(code, verboseApiLogging);
        apiCalls += incomeStatement.apiCalls();
        mergeIncomeStatement(halfByKey, incomeStatement.rows());
        logSourceSnapshotByHalf("KIS_INCOME_STATEMENT", code, fromYear, toYear, halfByKey, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows balanceSheet =
                kisFinanceStatementClient.fetchQuarterlyBalanceSheet(code, verboseApiLogging);
        apiCalls += balanceSheet.apiCalls();
        mergeBalanceSheet(halfByKey, balanceSheet.rows());
        logSourceSnapshotByHalf("KIS_BALANCE_SHEET", code, fromYear, toYear, halfByKey, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows otherMajor =
                kisFinanceStatementClient.fetchQuarterlyOtherMajorRatios(code, verboseApiLogging);
        apiCalls += otherMajor.apiCalls();
        mergeOtherMajorRatios(halfByKey, otherMajor.rows());
        logSourceSnapshotByHalf("KIS_OTHER_MAJOR", code, fromYear, toYear, halfByKey, verboseApiLogging);

        Instant now = Instant.now();
        List<Object[]> batchArgs = new ArrayList<>();
        for (Map.Entry<HalfKey, HalfAccumulator> entry : halfByKey.entrySet()) {
            HalfKey key = entry.getKey();
            HalfAccumulator half = entry.getValue();
            applyDerivedValues(half);
            if (!half.hasAnyValue()) {
                continue;
            }

            batchArgs.add(new Object[] {
                    symbolId,
                    key.fiscalYear(),
                    key.fiscalHalf(),
                    false,
                    half.eps,
                    half.bps,
                    half.sps,
                    half.revenue,
                    half.operatingIncome,
                    half.netIncome,
                    half.totalAssets,
                    half.totalLiabilities,
                    half.totalEquity,
                    half.cash,
                    half.dps,
                    half.dividendYieldPct,
                    half.payoutRatioPct,
                    half.resolveSource(),
                    Timestamp.from(now)
            });
        }

        return new HalfBuildResult(batchArgs, apiCalls, dartApiCalls);
    }

    private int resolveDartApiBudget() {
        if (!openDartAnnualClient.isEnabled()) {
            return 0;
        }
        return Math.max(0, openDartProperties.getMaxApiCallsPerRun());
    }

    private int mergeFromOpenDartIfRequired(
            String stockCode,
            int fromYear,
            int toYear,
            Map<HalfKey, HalfAccumulator> halfByKey,
            int remainingDartApiBudget,
            boolean verboseApiLogging) {
        if (!openDartAnnualClient.isEnabled() || remainingDartApiBudget <= 0) {
            return 0;
        }

        int dartApiCalls = 0;
        for (int year = fromYear; year <= toYear; year++) {
            HalfKey half1Key = new HalfKey(year, FIRST_HALF);
            HalfKey half2Key = new HalfKey(year, SECOND_HALF);
            HalfAccumulator half1 = halfByKey.get(half1Key);
            HalfAccumulator half2 = halfByKey.get(half2Key);

            if (half1 != null && half1.needsDartEnrichment() && dartApiCalls < remainingDartApiBudget) {
                if (half1.needsStatementFromDart()) {
                    log.debug("[MarketDataHalfFundamentalSync] DART enrich start. code={} year={} half={} kind=statement",
                            stockCode, year, FIRST_HALF);
                    OpenDartAnnualClient.StatementFetchResult statementFetchResult =
                            openDartAnnualClient.fetchHalfYearStatement(stockCode, year, verboseApiLogging);
                    dartApiCalls += statementFetchResult.apiCalls();
                    mergeFromDartStatement(half1, statementFetchResult.data());
                }
                if (half1.needsPerShareFromDart() && dartApiCalls < remainingDartApiBudget) {
                    log.debug("[MarketDataHalfFundamentalSync] DART enrich start. code={} year={} half={} kind=per-share",
                            stockCode, year, FIRST_HALF);
                    OpenDartAnnualClient.PerShareFetchResult perShareFetchResult =
                            openDartAnnualClient.fetchHalfYearPerShare(stockCode, year, verboseApiLogging);
                    dartApiCalls += perShareFetchResult.apiCalls();
                    mergeFromDartPerShare(half1, perShareFetchResult.data());
                }
            }

            if (half2 != null && half2.needsDartEnrichment() && dartApiCalls < remainingDartApiBudget) {
                if (half2.needsStatementFromDart()) {
                    log.debug("[MarketDataHalfFundamentalSync] DART enrich start. code={} year={} half={} kind=statement",
                            stockCode, year, SECOND_HALF);
                    OpenDartAnnualClient.StatementFetchResult statementFetchResult =
                            openDartAnnualClient.fetchAnnualStatement(stockCode, year, verboseApiLogging);
                    dartApiCalls += statementFetchResult.apiCalls();
                    mergeFromDartStatement(half2, statementFetchResult.data());
                }
                if (half2.needsPerShareFromDart() && dartApiCalls < remainingDartApiBudget) {
                    log.debug("[MarketDataHalfFundamentalSync] DART enrich start. code={} year={} half={} kind=per-share",
                            stockCode, year, SECOND_HALF);
                    OpenDartAnnualClient.PerShareFetchResult perShareFetchResult =
                            openDartAnnualClient.fetchAnnualPerShare(stockCode, year, verboseApiLogging);
                    dartApiCalls += perShareFetchResult.apiCalls();
                    mergeFromDartPerShare(half2, perShareFetchResult.data());
                }
            }
        }
        return dartApiCalls;
    }

    private void mergeFromDartStatement(HalfAccumulator half, OpenDartAnnualClient.StatementData statementData) {
        if (statementData == null) {
            return;
        }
        half.revenue = fillIfAbsent(half, half.revenue, statementData.revenue());
        half.operatingIncome = fillIfAbsent(half, half.operatingIncome, statementData.operatingIncome());
        half.netIncome = fillIfAbsent(half, half.netIncome, statementData.netIncome());
        half.totalAssets = fillIfAbsent(half, half.totalAssets, statementData.totalAssets());
        half.totalLiabilities = fillIfAbsent(half, half.totalLiabilities, statementData.totalLiabilities());
        half.totalEquity = fillIfAbsent(half, half.totalEquity, statementData.totalEquity());
        half.cash = fillIfAbsent(half, half.cash, statementData.cash());
    }

    private void mergeFromDartPerShare(HalfAccumulator half, OpenDartAnnualClient.PerShareData perShareData) {
        if (perShareData == null) {
            return;
        }
        half.eps = fillIfAbsent(half, half.eps, perShareData.eps());
        half.bps = fillIfAbsent(half, half.bps, perShareData.bps());
        half.sps = fillIfAbsent(half, half.sps, perShareData.sps());
        half.dps = fillIfAbsentOrZero(half, half.dps, perShareData.dps());
        half.dividendYieldPct = fillIfAbsentOrZero(half, half.dividendYieldPct, perShareData.dividendYieldPct());
        half.payoutRatioPct = fillIfAbsentOrZero(half, half.payoutRatioPct, perShareData.payoutRatioPct());
    }

    private void mergeFinancialRatio(Map<HalfKey, HalfAccumulator> halfByKey, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            HalfKey key = toHalfKey(row.get("stac_yymm"));
            if (key == null) {
                continue;
            }
            HalfAccumulator half = halfByKey.get(key);
            if (half == null) {
                continue;
            }

            half.eps = fillIfNullOrZeroFromKis(half, half.eps, pickDecimal(row, "eps"));
            half.bps = fillIfNullOrZeroFromKis(half, half.bps, pickDecimal(row, "bps"));
            half.sps = fillIfNullOrZeroFromKis(half, half.sps, pickDecimal(row, "sps"));
            half.dps = fillIfNullOrZeroFromKis(half, half.dps, pickDecimal(row, "dps"));
            half.dividendYieldPct = fillIfNullOrZeroFromKis(half, half.dividendYieldPct,
                    pickDecimalNonZero(row, "dividend_yield", "dividend_yield_rate", "div_yield", "dvdn_yld"));
            half.payoutRatioPct = fillIfNullOrZeroFromKis(half, half.payoutRatioPct,
                    pickDecimal(row, "payout_rate", "payout_ratio", "payout_ratio_pct"));
        }
    }

    private void mergeIncomeStatement(Map<HalfKey, HalfAccumulator> halfByKey, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            HalfKey key = toHalfKey(row.get("stac_yymm"));
            if (key == null) {
                continue;
            }
            HalfAccumulator half = halfByKey.get(key);
            if (half == null) {
                continue;
            }

            half.revenue = fillIfNullOrZeroFromKis(half, half.revenue,
                    toWonFromKisAmount(pickDecimal(row, "sale_account", "revenue", "sales")));
            half.operatingIncome = fillIfNullOrZeroFromKis(half, half.operatingIncome,
                    toWonFromKisAmount(pickDecimal(row, "bsop_prti", "operating_income")));
            half.netIncome = fillIfNullOrZeroFromKis(half, half.netIncome,
                    toWonFromKisAmount(pickDecimal(row, "thtr_ntin", "net_income")));
        }
    }

    private void mergeBalanceSheet(Map<HalfKey, HalfAccumulator> halfByKey, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            HalfKey key = toHalfKey(row.get("stac_yymm"));
            if (key == null) {
                continue;
            }
            HalfAccumulator half = halfByKey.get(key);
            if (half == null) {
                continue;
            }

            half.totalAssets = fillIfNullOrZeroFromKis(half, half.totalAssets,
                    toWonFromKisAmount(pickDecimal(row, "total_aset", "total_assets")));
            half.totalLiabilities = fillIfNullOrZeroFromKis(half, half.totalLiabilities,
                    toWonFromKisAmount(pickDecimal(row, "total_lblt", "total_liabilities")));
            half.totalEquity = fillIfNullOrZeroFromKis(half, half.totalEquity,
                    toWonFromKisAmount(pickDecimal(row, "total_cptl", "total_equity")));
            half.cash = fillIfNullOrZeroFromKis(half, half.cash,
                    toWonFromKisAmount(pickDecimal(row, "cash", "cash_and_cash_equivalents", "cash_dpst", "cash_equiv")));
        }
    }

    private void mergeOtherMajorRatios(Map<HalfKey, HalfAccumulator> halfByKey, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            HalfKey key = toHalfKey(row.get("stac_yymm"));
            if (key == null) {
                continue;
            }
            HalfAccumulator half = halfByKey.get(key);
            if (half == null) {
                continue;
            }

            half.payoutRatioPct = fillIfNullOrZeroFromKis(half, half.payoutRatioPct,
                    pickDecimal(row, "payout_rate", "payout_ratio", "payout_ratio_pct"));
            half.dps = fillIfNullOrZeroFromKis(half, half.dps, pickDecimal(row, "dps"));
            half.dividendYieldPct = fillIfNullOrZeroFromKis(half, half.dividendYieldPct,
                    pickDecimalNonZero(row, "dividend_yield", "dividend_yield_rate", "div_yield", "dvdn_yld"));
        }
    }

    private void applyDerivedValues(HalfAccumulator half) {
        if (half.dps == null
                && half.eps != null
                && half.payoutRatioPct != null) {
            half.dps = half.eps.multiply(half.payoutRatioPct)
                    .divide(ONE_HUNDRED, 4, RoundingMode.HALF_UP);
        }

        if (half.payoutRatioPct == null
                && half.dps != null
                && half.eps != null
                && half.eps.compareTo(BigDecimal.ZERO) != 0) {
            half.payoutRatioPct = half.dps.divide(half.eps, 6, RoundingMode.HALF_UP)
                    .multiply(ONE_HUNDRED)
                    .setScale(3, RoundingMode.HALF_UP);
        }
    }

    private BigDecimal fillIfAbsent(HalfAccumulator half, BigDecimal current, BigDecimal incoming) {
        if (current != null || incoming == null) {
            return current;
        }
        half.hasDartValue = true;
        return incoming;
    }

    private BigDecimal fillIfAbsentOrZero(HalfAccumulator half, BigDecimal current, BigDecimal incoming) {
        if (incoming == null) {
            return current;
        }
        if (current == null || current.compareTo(BigDecimal.ZERO) == 0) {
            half.hasDartValue = true;
            return incoming;
        }
        return current;
    }

    private BigDecimal fillIfNullOrZeroFromKis(HalfAccumulator half, BigDecimal current, BigDecimal incoming) {
        if (incoming == null) {
            return current;
        }
        if (current == null || current.compareTo(BigDecimal.ZERO) == 0) {
            half.hasKisValue = true;
            return incoming;
        }
        return current;
    }

    private void logSourceSnapshotByHalf(
            String sourceStage,
            String code,
            int fromYear,
            int toYear,
            Map<HalfKey, HalfAccumulator> halfByKey,
            boolean verboseApiLogging) {
        if (!verboseApiLogging) {
            return;
        }
        for (int year = fromYear; year <= toYear; year++) {
            for (short fiscalHalf : List.of(FIRST_HALF, SECOND_HALF)) {
                HalfAccumulator half = halfByKey.get(new HalfKey(year, fiscalHalf));
                if (half == null) {
                    continue;
                }
                log.debug("[MarketDataHalfFundamentalSync] sourceSnapshot. code={} year={} half={} source={} values={}",
                        code, year, fiscalHalf, sourceStage, summarizeHalf(half));
            }
        }
    }

    private String summarizeHalf(HalfAccumulator half) {
        return "{eps=" + half.eps
                + ", bps=" + half.bps
                + ", sps=" + half.sps
                + ", revenue=" + half.revenue
                + ", operatingIncome=" + half.operatingIncome
                + ", netIncome=" + half.netIncome
                + ", totalAssets=" + half.totalAssets
                + ", totalLiabilities=" + half.totalLiabilities
                + ", totalEquity=" + half.totalEquity
                + ", cash=" + half.cash
                + ", dps=" + half.dps
                + ", dividendYieldPct=" + half.dividendYieldPct
                + ", payoutRatioPct=" + half.payoutRatioPct
                + "}";
    }

    private int resolveAnchorYear(LocalDate anchorDate) {
        LocalDate base = anchorDate == null ? LocalDate.now(KST) : anchorDate;
        return base.getYear() - 1;
    }

    private int resolveFromYear(int toYear) {
        return Math.min(HISTORY_FROM_YEAR, toYear);
    }

    private HalfKey toHalfKey(String stacYymm) {
        Integer fiscalYear = parseYear(stacYymm);
        Short fiscalHalf = parseHalf(stacYymm);
        if (fiscalYear == null || fiscalHalf == null) {
            return null;
        }
        return new HalfKey(fiscalYear, fiscalHalf);
    }

    private Integer parseYear(String stacYymm) {
        if (stacYymm == null || stacYymm.isBlank()) {
            return null;
        }
        String digits = stacYymm.replaceAll("[^0-9]", "");
        if (digits.length() < 4) {
            return null;
        }
        try {
            return Integer.parseInt(digits.substring(0, 4));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Short parseHalf(String stacYymm) {
        if (stacYymm == null || stacYymm.isBlank()) {
            return null;
        }
        String digits = stacYymm.replaceAll("[^0-9]", "");
        if (digits.length() < 6) {
            return null;
        }
        try {
            int month = Integer.parseInt(digits.substring(4, 6));
            if (month == 6) {
                return FIRST_HALF;
            }
            if (month == 12) {
                return SECOND_HALF;
            }
            return null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private BigDecimal pickDecimal(Map<String, String> row, String... keys) {
        for (String key : keys) {
            BigDecimal parsed = parseDecimal(row.get(key));
            if (parsed != null) {
                return parsed;
            }
        }
        return null;
    }

    private BigDecimal pickDecimalNonZero(Map<String, String> row, String... keys) {
        for (String key : keys) {
            BigDecimal parsed = parseDecimal(row.get(key));
            if (parsed != null && parsed.compareTo(BigDecimal.ZERO) != 0) {
                return parsed;
            }
        }
        return null;
    }

    private BigDecimal toWonFromKisAmount(BigDecimal amount) {
        if (amount == null) {
            return null;
        }
        return amount.multiply(ONE_MILLION);
    }

    private BigDecimal parseDecimal(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }

        String normalized = raw.trim().replace(",", "").replace("%", "");
        if (normalized.isBlank() || "-".equals(normalized)) {
            return null;
        }

        boolean negativeByBrackets = normalized.startsWith("(") && normalized.endsWith(")");
        if (negativeByBrackets) {
            normalized = "-" + normalized.substring(1, normalized.length() - 1);
        }

        try {
            return new BigDecimal(normalized);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private record HalfKey(int fiscalYear, short fiscalHalf) {
    }

    private static final class HalfAccumulator {
        private BigDecimal eps;
        private BigDecimal bps;
        private BigDecimal sps;
        private BigDecimal revenue;
        private BigDecimal operatingIncome;
        private BigDecimal netIncome;
        private BigDecimal totalAssets;
        private BigDecimal totalLiabilities;
        private BigDecimal totalEquity;
        private BigDecimal cash;
        private BigDecimal dps;
        private BigDecimal dividendYieldPct;
        private BigDecimal payoutRatioPct;
        private boolean hasKisValue;
        private boolean hasDartValue;

        private boolean needsStatementFromDart() {
            return revenue == null
                    || operatingIncome == null
                    || netIncome == null
                    || totalAssets == null
                    || totalLiabilities == null
                    || totalEquity == null
                    || cash == null;
        }

        private boolean needsPerShareFromDart() {
            return eps == null
                    || bps == null
                    || sps == null
                    || isNullOrZero(dps)
                    || isNullOrZero(dividendYieldPct)
                    || isNullOrZero(payoutRatioPct);
        }

        private boolean needsDartEnrichment() {
            return needsStatementFromDart() || needsPerShareFromDart();
        }

        private String resolveSource() {
            if (hasKisValue && hasDartValue) {
                return SOURCE_NAME + "+DART";
            }
            if (hasDartValue) {
                return "DART";
            }
            return SOURCE_NAME;
        }

        private boolean hasAnyValue() {
            return eps != null
                    || bps != null
                    || sps != null
                    || revenue != null
                    || operatingIncome != null
                    || netIncome != null
                    || totalAssets != null
                    || totalLiabilities != null
                    || totalEquity != null
                    || cash != null
                    || dps != null
                    || dividendYieldPct != null
                    || payoutRatioPct != null;
        }

        private boolean isNullOrZero(BigDecimal value) {
            return value == null || value.compareTo(BigDecimal.ZERO) == 0;
        }
    }

    private record HalfBuildResult(List<Object[]> rows, int apiCalls, int dartApiCalls) {
    }

    public record HalfHistorySyncResult(
            int fromYear,
            int toYear,
            int targetSymbols,
            int symbolsWithRows,
            int halfRows,
            int skipped,
            int failed,
            int apiCalls) {
    }
}
