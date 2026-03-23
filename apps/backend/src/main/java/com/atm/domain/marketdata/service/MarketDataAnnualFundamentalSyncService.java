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
public class MarketDataAnnualFundamentalSyncService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final int HISTORY_FROM_YEAR = 2013;
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal ONE_MILLION = BigDecimal.valueOf(1_000_000);
    private static final String SOURCE_NAME = "KIS-FINANCE";

    private static final String UPSERT_ANNUAL_SQL = """
            INSERT INTO fundamentals_annual (
                symbol_id, fiscal_year, is_estimate,
                eps, bps, sps,
                revenue, operating_income, net_income,
                total_assets, total_liabilities, total_equity, cash,
                dps, dividend_yield_pct, payout_ratio_pct,
                source, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (symbol_id, fiscal_year, is_estimate) DO UPDATE SET
                eps = COALESCE(EXCLUDED.eps, fundamentals_annual.eps),
                bps = COALESCE(EXCLUDED.bps, fundamentals_annual.bps),
                sps = COALESCE(EXCLUDED.sps, fundamentals_annual.sps),
                revenue = COALESCE(EXCLUDED.revenue, fundamentals_annual.revenue),
                operating_income = COALESCE(EXCLUDED.operating_income, fundamentals_annual.operating_income),
                net_income = COALESCE(EXCLUDED.net_income, fundamentals_annual.net_income),
                total_assets = COALESCE(EXCLUDED.total_assets, fundamentals_annual.total_assets),
                total_liabilities = COALESCE(EXCLUDED.total_liabilities, fundamentals_annual.total_liabilities),
                total_equity = COALESCE(EXCLUDED.total_equity, fundamentals_annual.total_equity),
                cash = COALESCE(EXCLUDED.cash, fundamentals_annual.cash),
                dps = COALESCE(EXCLUDED.dps, fundamentals_annual.dps),
                dividend_yield_pct = COALESCE(EXCLUDED.dividend_yield_pct, fundamentals_annual.dividend_yield_pct),
                payout_ratio_pct = COALESCE(EXCLUDED.payout_ratio_pct, fundamentals_annual.payout_ratio_pct),
                source = CASE
                    WHEN fundamentals_annual.source IS NULL OR fundamentals_annual.source = '' THEN EXCLUDED.source
                    WHEN POSITION(EXCLUDED.source IN fundamentals_annual.source) > 0 THEN fundamentals_annual.source
                    ELSE fundamentals_annual.source || '+' || EXCLUDED.source
                END,
                updated_at = EXCLUDED.updated_at
            """;

    private final SymbolRepository symbolRepository;
    private final KisFinanceStatementClient kisFinanceStatementClient;
    private final OpenDartAnnualClient openDartAnnualClient;
    private final OpenDartProperties openDartProperties;
    private final JdbcTemplate jdbcTemplate;

    public AnnualHistorySyncResult collectSixYearsForActiveSymbols(Long startId, LocalDate anchorDate) {
        Long safeStartId = (startId == null || startId < 1) ? 1L : startId;
        int toYear = resolveAnchorYear(anchorDate);
        int fromYear = resolveFromYear(toYear);

        List<Symbol> symbols = symbolRepository.findActiveSymbolsByStartId(safeStartId);
        return collectAnnualRows(symbols, fromYear, toYear, "startId=" + safeStartId);
    }

    public AnnualHistorySyncResult collectSixYearsForSingleCode(String code, LocalDate anchorDate) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("code is required");
        }
        int toYear = resolveAnchorYear(anchorDate);
        int fromYear = resolveFromYear(toYear);

        Symbol symbol = symbolRepository.findByCode(code.trim())
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + code));
        return collectAnnualRows(List.of(symbol), fromYear, toYear, "code=" + symbol.getCode());
    }

    public AnnualHistorySyncResult collectSixYearsForSingleSymbolId(Long symbolId, LocalDate anchorDate) {
        if (symbolId == null || symbolId <= 0) {
            throw new IllegalArgumentException("symbolId is required");
        }
        int toYear = resolveAnchorYear(anchorDate);
        int fromYear = resolveFromYear(toYear);

        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));
        return collectAnnualRows(List.of(symbol), fromYear, toYear, "symbolId=" + symbolId);
    }

    public AnnualHistorySyncResult collectOneYearForSingleSymbolId(Long symbolId, LocalDate anchorDate) {
        if (symbolId == null || symbolId <= 0) {
            throw new IllegalArgumentException("symbolId is required");
        }
        int toYear = resolveAnchorYear(anchorDate);
        int fromYear = resolveFromYearForLookback(toYear, 1);

        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));
        return collectAnnualRows(List.of(symbol), fromYear, toYear, "symbolId=" + symbolId + " lookbackYears=1");
    }

    private AnnualHistorySyncResult collectAnnualRows(
            List<Symbol> symbols,
            int fromYear,
            int toYear,
            String context) {
        boolean verboseApiLogging = symbols.size() == 1 && log.isDebugEnabled();
        int symbolsWithRows = 0;
        int annualRows = 0;
        int skipped = 0;
        int failed = 0;
        int apiCalls = 0;
        int remainingDartApiBudget = resolveDartApiBudget();
        boolean dartEnabled = openDartAnnualClient.isEnabled();

        if (dartEnabled) {
            log.info("[MarketDataAnnualFundamentalSync] DART enrich enabled. context={} maxApiCallsPerRun={} verboseApiLogging={}",
                    context, remainingDartApiBudget, verboseApiLogging);
        } else {
            log.info("[MarketDataAnnualFundamentalSync] DART enrich disabled. context={} propertyEnabled={} apiKeyPresent={} verboseApiLogging={}",
                    context,
                    openDartProperties.isEnabled(),
                    StringUtils.hasText(openDartProperties.getApiKey()),
                    verboseApiLogging);
        }

        for (int i = 0; i < symbols.size(); i++) {
            Symbol symbol = symbols.get(i);
            try {
                AnnualBuildResult annualBuild = buildAnnualRows(
                        symbol.getId(),
                        symbol.getCode(),
                        fromYear,
                        toYear,
                        remainingDartApiBudget,
                        verboseApiLogging);
                apiCalls += annualBuild.apiCalls();
                remainingDartApiBudget = Math.max(0, remainingDartApiBudget - annualBuild.dartApiCalls());
                if (annualBuild.rows().isEmpty()) {
                    skipped++;
                    continue;
                }

                jdbcTemplate.batchUpdate(UPSERT_ANNUAL_SQL, annualBuild.rows());
                symbolsWithRows++;
                annualRows += annualBuild.rows().size();

                if ((i + 1) % 100 == 0 || i == symbols.size() - 1) {
                    log.info("[MarketDataAnnualFundamentalSync] progress {}/{} ({})", i + 1, symbols.size(), context);
                }
            } catch (Exception e) {
                failed++;
                log.warn("[MarketDataAnnualFundamentalSync] failed. id={} code={} message={}",
                symbol.getId(), symbol.getCode(), e.getMessage());
            }
        }

        log.info("[MarketDataAnnualFundamentalSync] done. context={} fromYear={} toYear={} target={} symbolsWithRows={} annualRows={} skipped={} failed={} apiCalls={}",
                context, fromYear, toYear, symbols.size(), symbolsWithRows, annualRows, skipped, failed, apiCalls);

        return new AnnualHistorySyncResult(
                fromYear,
                toYear,
                symbols.size(),
                symbolsWithRows,
                annualRows,
                skipped,
                failed,
                apiCalls);
    }

    private int resolveDartApiBudget() {
        if (!openDartAnnualClient.isEnabled()) {
            return 0;
        }
        return Math.max(0, openDartProperties.getMaxApiCallsPerRun());
    }

    private AnnualBuildResult buildAnnualRows(
            Long symbolId,
            String code,
            int fromYear,
            int toYear,
            int remainingDartApiBudget,
            boolean verboseApiLogging) {
        Map<Integer, AnnualAccumulator> annualByYear = new LinkedHashMap<>();
        for (int year = fromYear; year <= toYear; year++) {
            annualByYear.put(year, new AnnualAccumulator());
        }

        int apiCalls = 0;
        int dartApiCalls = mergeFromOpenDartIfRequired(
                code,
                fromYear,
                toYear,
                annualByYear,
                remainingDartApiBudget,
                verboseApiLogging);
        apiCalls += dartApiCalls;
        logSourceSnapshotByYear("DART", code, fromYear, toYear, annualByYear, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows financialRatio =
                kisFinanceStatementClient.fetchAnnualFinancialRatio(code, verboseApiLogging);
        apiCalls += financialRatio.apiCalls();
        mergeFinancialRatio(annualByYear, financialRatio.rows());
        logSourceSnapshotByYear("KIS_FINANCIAL_RATIO", code, fromYear, toYear, annualByYear, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows incomeStatement =
                kisFinanceStatementClient.fetchAnnualIncomeStatement(code, verboseApiLogging);
        apiCalls += incomeStatement.apiCalls();
        mergeIncomeStatement(annualByYear, incomeStatement.rows());
        logSourceSnapshotByYear("KIS_INCOME_STATEMENT", code, fromYear, toYear, annualByYear, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows balanceSheet =
                kisFinanceStatementClient.fetchAnnualBalanceSheet(code, verboseApiLogging);
        apiCalls += balanceSheet.apiCalls();
        mergeBalanceSheet(annualByYear, balanceSheet.rows());
        logSourceSnapshotByYear("KIS_BALANCE_SHEET", code, fromYear, toYear, annualByYear, verboseApiLogging);

        KisFinanceStatementClient.FinanceRows otherMajor =
                kisFinanceStatementClient.fetchAnnualOtherMajorRatios(code, verboseApiLogging);
        apiCalls += otherMajor.apiCalls();
        mergeOtherMajorRatios(annualByYear, otherMajor.rows());
        logSourceSnapshotByYear("KIS_OTHER_MAJOR", code, fromYear, toYear, annualByYear, verboseApiLogging);

        Instant now = Instant.now();
        List<Object[]> batchArgs = new ArrayList<>();
        for (Map.Entry<Integer, AnnualAccumulator> entry : annualByYear.entrySet()) {
            int fiscalYear = entry.getKey();
            AnnualAccumulator annual = entry.getValue();
            applyDerivedValues(annual);
            if (!annual.hasAnyValue()) {
                continue;
            }

            batchArgs.add(new Object[] {
                    symbolId,
                    fiscalYear,
                    false,
                    annual.eps,
                    annual.bps,
                    annual.sps,
                    annual.revenue,
                    annual.operatingIncome,
                    annual.netIncome,
                    annual.totalAssets,
                    annual.totalLiabilities,
                    annual.totalEquity,
                    annual.cash,
                    annual.dps,
                    annual.dividendYieldPct,
                    annual.payoutRatioPct,
                    annual.resolveSource(),
                    Timestamp.from(now)
            });
        }

        return new AnnualBuildResult(batchArgs, apiCalls, dartApiCalls);
    }

    private int mergeFromOpenDartIfRequired(
            String stockCode,
            int fromYear,
            int toYear,
            Map<Integer, AnnualAccumulator> annualByYear,
            int remainingDartApiBudget,
            boolean verboseApiLogging) {
        if (!openDartAnnualClient.isEnabled() || remainingDartApiBudget <= 0) {
            if (!openDartAnnualClient.isEnabled()) {
                log.debug("[MarketDataAnnualFundamentalSync] DART enrich skipped. reason=disabled stockCode={}", stockCode);
            } else {
                log.debug("[MarketDataAnnualFundamentalSync] DART enrich skipped. reason=api_budget_exhausted stockCode={}", stockCode);
            }
            return 0;
        }

        int dartApiCalls = 0;
        for (int year = fromYear; year <= toYear; year++) {
            AnnualAccumulator annual = annualByYear.get(year);
            if (annual == null || !annual.needsDartEnrichment()) {
                continue;
            }
            if (dartApiCalls >= remainingDartApiBudget) {
                break;
            }

            if (annual.needsStatementFromDart()) {
                log.debug("[MarketDataAnnualFundamentalSync] DART enrich start. code={} year={} kind=statement",
                        stockCode, year);
                OpenDartAnnualClient.StatementFetchResult statementFetchResult =
                        openDartAnnualClient.fetchAnnualStatement(stockCode, year, verboseApiLogging);
                dartApiCalls += statementFetchResult.apiCalls();
                mergeFromDartStatement(annual, statementFetchResult.data());
            }

            if (dartApiCalls >= remainingDartApiBudget) {
                break;
            }

            if (annual.needsPerShareFromDart()) {
                log.debug("[MarketDataAnnualFundamentalSync] DART enrich start. code={} year={} kind=per-share",
                        stockCode, year);
                OpenDartAnnualClient.PerShareFetchResult perShareFetchResult =
                        openDartAnnualClient.fetchAnnualPerShare(stockCode, year, verboseApiLogging);
                dartApiCalls += perShareFetchResult.apiCalls();
                mergeFromDartPerShare(annual, perShareFetchResult.data());
            }

            log.debug("[MarketDataAnnualFundamentalSync] DART enrich done. code={} year={} values={}",
                    stockCode,
                    year,
                    summarizeAnnual(annual));
        }
        return dartApiCalls;
    }

    private void mergeFromDartStatement(AnnualAccumulator annual, OpenDartAnnualClient.StatementData statementData) {
        if (statementData == null) {
            return;
        }
        annual.revenue = fillIfAbsent(annual, annual.revenue, statementData.revenue());
        annual.operatingIncome = fillIfAbsent(annual, annual.operatingIncome, statementData.operatingIncome());
        annual.netIncome = fillIfAbsent(annual, annual.netIncome, statementData.netIncome());
        annual.totalAssets = fillIfAbsent(annual, annual.totalAssets, statementData.totalAssets());
        annual.totalLiabilities = fillIfAbsent(annual, annual.totalLiabilities, statementData.totalLiabilities());
        annual.totalEquity = fillIfAbsent(annual, annual.totalEquity, statementData.totalEquity());
        annual.cash = fillIfAbsent(annual, annual.cash, statementData.cash());
    }

    private void mergeFromDartPerShare(AnnualAccumulator annual, OpenDartAnnualClient.PerShareData perShareData) {
        if (perShareData == null) {
            return;
        }
        annual.eps = fillIfAbsent(annual, annual.eps, perShareData.eps());
        annual.bps = fillIfAbsent(annual, annual.bps, perShareData.bps());
        annual.sps = fillIfAbsent(annual, annual.sps, perShareData.sps());
        annual.dps = fillIfAbsentOrZero(annual, annual.dps, perShareData.dps());
        annual.dividendYieldPct = fillIfAbsentOrZero(annual, annual.dividendYieldPct, perShareData.dividendYieldPct());
        annual.payoutRatioPct = fillIfAbsentOrZero(annual, annual.payoutRatioPct, perShareData.payoutRatioPct());
    }

    private BigDecimal fillIfAbsent(AnnualAccumulator annual, BigDecimal current, BigDecimal incoming) {
        if (current != null || incoming == null) {
            return current;
        }
        annual.hasDartValue = true;
        return incoming;
    }

    private BigDecimal fillIfAbsentOrZero(AnnualAccumulator annual, BigDecimal current, BigDecimal incoming) {
        if (incoming == null) {
            return current;
        }
        if (current == null || current.compareTo(BigDecimal.ZERO) == 0) {
            annual.hasDartValue = true;
            return incoming;
        }
        return current;
    }

    private void mergeFinancialRatio(Map<Integer, AnnualAccumulator> annualByYear, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            Integer year = parseYear(row.get("stac_yymm"));
            if (year == null) {
                continue;
            }
            AnnualAccumulator annual = annualByYear.get(year);
            if (annual == null) {
                continue;
            }

            annual.eps = fillIfNullOrZeroFromKis(annual, annual.eps, pickDecimal(row, "eps"));
            annual.bps = fillIfNullOrZeroFromKis(annual, annual.bps, pickDecimal(row, "bps"));
            annual.sps = fillIfNullOrZeroFromKis(annual, annual.sps, pickDecimal(row, "sps"));
            annual.dps = fillIfNullOrZeroFromKis(annual, annual.dps, pickDecimal(row, "dps"));
            annual.dividendYieldPct = fillIfNullOrZeroFromKis(annual, annual.dividendYieldPct,
                    pickDecimalNonZero(row, "dividend_yield", "dividend_yield_rate", "div_yield", "dvdn_yld"));
            annual.payoutRatioPct = fillIfNullOrZeroFromKis(annual, annual.payoutRatioPct,
                    pickDecimal(row, "payout_rate", "payout_ratio", "payout_ratio_pct"));
        }
    }

    private void mergeIncomeStatement(Map<Integer, AnnualAccumulator> annualByYear, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            Integer year = parseYear(row.get("stac_yymm"));
            if (year == null) {
                continue;
            }
            AnnualAccumulator annual = annualByYear.get(year);
            if (annual == null) {
                continue;
            }

            annual.revenue = fillIfNullOrZeroFromKis(annual, annual.revenue,
                    toWonFromKisAmount(pickDecimal(row, "sale_account", "revenue", "sales")));
            annual.operatingIncome = fillIfNullOrZeroFromKis(annual, annual.operatingIncome,
                    toWonFromKisAmount(pickDecimal(row, "bsop_prti", "operating_income")));
            annual.netIncome = fillIfNullOrZeroFromKis(annual, annual.netIncome,
                    toWonFromKisAmount(pickDecimal(row, "thtr_ntin", "net_income")));
        }
    }

    private void mergeBalanceSheet(Map<Integer, AnnualAccumulator> annualByYear, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            Integer year = parseYear(row.get("stac_yymm"));
            if (year == null) {
                continue;
            }
            AnnualAccumulator annual = annualByYear.get(year);
            if (annual == null) {
                continue;
            }

            annual.totalAssets = fillIfNullOrZeroFromKis(annual, annual.totalAssets,
                    toWonFromKisAmount(pickDecimal(row, "total_aset", "total_assets")));
            annual.totalLiabilities = fillIfNullOrZeroFromKis(annual, annual.totalLiabilities,
                    toWonFromKisAmount(pickDecimal(row, "total_lblt", "total_liabilities")));
            annual.totalEquity = fillIfNullOrZeroFromKis(annual, annual.totalEquity,
                    toWonFromKisAmount(pickDecimal(row, "total_cptl", "total_equity")));
            annual.cash = fillIfNullOrZeroFromKis(annual, annual.cash,
                    toWonFromKisAmount(pickDecimal(row, "cash", "cash_and_cash_equivalents", "cash_dpst", "cash_equiv")));
        }
    }

    private void mergeOtherMajorRatios(Map<Integer, AnnualAccumulator> annualByYear, List<Map<String, String>> rows) {
        for (Map<String, String> row : rows) {
            Integer year = parseYear(row.get("stac_yymm"));
            if (year == null) {
                continue;
            }
            AnnualAccumulator annual = annualByYear.get(year);
            if (annual == null) {
                continue;
            }

            annual.payoutRatioPct = fillIfNullOrZeroFromKis(annual, annual.payoutRatioPct, pickDecimal(row, "payout_rate", "payout_ratio"));
            annual.dps = fillIfNullOrZeroFromKis(annual, annual.dps, pickDecimal(row, "dps"));
            annual.dividendYieldPct = fillIfNullOrZeroFromKis(annual, annual.dividendYieldPct,
                    pickDecimalNonZero(row, "dividend_yield", "dividend_yield_rate", "div_yield"));
        }
    }

    private void applyDerivedValues(AnnualAccumulator annual) {
        if (annual.dps == null
                && annual.eps != null
                && annual.payoutRatioPct != null) {
            annual.dps = annual.eps.multiply(annual.payoutRatioPct)
                    .divide(ONE_HUNDRED, 4, RoundingMode.HALF_UP);
        }

        if (annual.payoutRatioPct == null
                && annual.dps != null
                && annual.eps != null
                && annual.eps.compareTo(BigDecimal.ZERO) != 0) {
            annual.payoutRatioPct = annual.dps.divide(annual.eps, 6, RoundingMode.HALF_UP)
                    .multiply(ONE_HUNDRED)
                    .setScale(3, RoundingMode.HALF_UP);
        }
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

    private BigDecimal fillIfNullOrZeroFromKis(AnnualAccumulator annual, BigDecimal current, BigDecimal incoming) {
        if (incoming == null) {
            return current;
        }
        if (current == null || current.compareTo(BigDecimal.ZERO) == 0) {
            annual.hasKisValue = true;
            return incoming;
        }
        return current;
    }

    private int resolveAnchorYear(LocalDate anchorDate) {
        LocalDate base = anchorDate == null ? LocalDate.now(KST) : anchorDate;
        return base.getYear() - 1;
    }

    private int resolveFromYear(int toYear) {
        return Math.min(HISTORY_FROM_YEAR, toYear);
    }

    private int resolveFromYearForLookback(int toYear, int lookbackYears) {
        int safeLookbackYears = Math.max(1, lookbackYears);
        int candidate = toYear - (safeLookbackYears - 1);
        return Math.max(HISTORY_FROM_YEAR, candidate);
    }

    private void logSourceSnapshotByYear(
            String sourceStage,
            String code,
            int fromYear,
            int toYear,
            Map<Integer, AnnualAccumulator> annualByYear,
            boolean verboseApiLogging) {
        if (!verboseApiLogging) {
            return;
        }
        for (int year = fromYear; year <= toYear; year++) {
            AnnualAccumulator annual = annualByYear.get(year);
            if (annual == null) {
                continue;
            }
            log.debug("[MarketDataAnnualFundamentalSync] sourceSnapshot. code={} year={} source={} values={}",
                    code, year, sourceStage, summarizeAnnual(annual));
        }
    }

    private String summarizeAnnual(AnnualAccumulator annual) {
        return "{eps=" + annual.eps
                + ", bps=" + annual.bps
                + ", sps=" + annual.sps
                + ", revenue=" + annual.revenue
                + ", operatingIncome=" + annual.operatingIncome
                + ", netIncome=" + annual.netIncome
                + ", totalAssets=" + annual.totalAssets
                + ", totalLiabilities=" + annual.totalLiabilities
                + ", totalEquity=" + annual.totalEquity
                + ", cash=" + annual.cash
                + ", dps=" + annual.dps
                + ", dividendYieldPct=" + annual.dividendYieldPct
                + ", payoutRatioPct=" + annual.payoutRatioPct
                + "}";
    }

    private static final class AnnualAccumulator {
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

    private record AnnualBuildResult(List<Object[]> rows, int apiCalls, int dartApiCalls) {
    }

    public record AnnualHistorySyncResult(
            int fromYear,
            int toYear,
            int targetSymbols,
            int symbolsWithRows,
            int annualRows,
            int skipped,
            int failed,
            int apiCalls) {
    }
}
