package com.atm.integration.opendart.client;

import com.atm.integration.opendart.config.OpenDartProperties;
import com.atm.integration.opendart.support.OpenDartRateLimiter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Slf4j
@Component
@RequiredArgsConstructor
public class OpenDartAnnualClient {

    private static final String CORP_CODE_ENDPOINT = "/api/corpCode.xml";
    private static final String FN_SINGL_ACNT_ALL_ENDPOINT = "/api/fnlttSinglAcntAll.json";
    private static final String FN_CMPNY_INDX_ENDPOINT = "/api/fnlttCmpnyIndx.json";
    private static final String ALOT_MATTER_ENDPOINT = "/api/alotMatter.json";
    private static final String STATUS_OK = "000";
    private static final String STATUS_NO_DATA = "013";
    private static final String REPORT_CODE_ANNUAL = "11011";
    private static final String REPORT_CODE_HALF_YEAR = "11012";
    private static final String IDX_CLASS_PER_SHARE = "M210000";
    private static final String IDX_CLASS_DIVIDEND = "M220000";
    private static final String FS_DIV_CONSOLIDATED = "CFS";
    private static final String FS_DIV_SEPARATE = "OFS";
    private static final Duration CORP_CODE_CACHE_TTL = Duration.ofHours(12);

    private final OpenDartProperties openDartProperties;
    private final OpenDartRateLimiter openDartRateLimiter;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    private final Object corpCodeLock = new Object();
    private volatile Map<String, String> corpCodeByStockCode = Map.of();
    private volatile Instant corpCodeLoadedAt = Instant.EPOCH;

    public boolean isEnabled() {
        return openDartProperties.isEnabled() && StringUtils.hasText(openDartProperties.getApiKey());
    }

    public StatementFetchResult fetchAnnualStatement(String stockCode, int fiscalYear) {
        return fetchAnnualStatement(stockCode, fiscalYear, false);
    }

    public StatementFetchResult fetchAnnualStatement(String stockCode, int fiscalYear, boolean verboseApiLogging) {
        return fetchStatement(stockCode, fiscalYear, REPORT_CODE_ANNUAL, "annual-statement", verboseApiLogging);
    }

    public StatementFetchResult fetchHalfYearStatement(String stockCode, int fiscalYear) {
        return fetchHalfYearStatement(stockCode, fiscalYear, false);
    }

    public StatementFetchResult fetchHalfYearStatement(String stockCode, int fiscalYear, boolean verboseApiLogging) {
        return fetchStatement(stockCode, fiscalYear, REPORT_CODE_HALF_YEAR, "half-year-statement", verboseApiLogging);
    }

    private StatementFetchResult fetchStatement(
            String stockCode,
            int fiscalYear,
            String reportCode,
            String logType,
            boolean verboseApiLogging) {
        if (!isEnabled()) {
            return new StatementFetchResult(StatementData.empty(), 0);
        }

        log.debug("[OpenDartAnnualClient] request start. type={} stockCode={} fiscalYear={} reportCode={}",
                logType, stockCode, fiscalYear, reportCode);
        CorpCodeResolveResult corpCodeResolveResult = resolveCorpCode(stockCode);
        int apiCalls = corpCodeResolveResult.apiCalls();
        String corpCode = corpCodeResolveResult.corpCode();
        if (!StringUtils.hasText(corpCode)) {
            log.debug("[OpenDartAnnualClient] request skip. type={} stockCode={} fiscalYear={} reportCode={} reason=corp_code_not_found",
                    logType, stockCode, fiscalYear, reportCode);
            return new StatementFetchResult(StatementData.empty(), apiCalls);
        }

        Map<String, String> baseParams = new LinkedHashMap<>();
        baseParams.put("crtfc_key", openDartProperties.getApiKey().trim());
        baseParams.put("corp_code", corpCode);
        baseParams.put("bsns_year", String.valueOf(fiscalYear));
        baseParams.put("reprt_code", reportCode);

        Map<String, String> cfsParams = new LinkedHashMap<>(baseParams);
        cfsParams.put("fs_div", FS_DIV_CONSOLIDATED);
        ApiCallResult cfsResult = callJson(FN_SINGL_ACNT_ALL_ENDPOINT, cfsParams);
        apiCalls += cfsResult.apiCalls();
        if (verboseApiLogging) {
            log.debug("[OpenDartAnnualClient] response payload. type={} stockCode={} fiscalYear={} reportCode={} fsDiv={} payload={}",
                    logType, stockCode, fiscalYear, reportCode, FS_DIV_CONSOLIDATED, toPayload(cfsResult.root()));
        }

        if (isSuccess(cfsResult.root())) {
            StatementData parsed = parseStatement(readList(cfsResult.root()));
            log.debug("[OpenDartAnnualClient] parsed. type={} stockCode={} fiscalYear={} reportCode={} source={} values={}",
                    logType, stockCode, fiscalYear, reportCode, FS_DIV_CONSOLIDATED, summarizeStatement(parsed));
            return new StatementFetchResult(parsed, apiCalls);
        }

        if (isNoData(cfsResult.root())) {
            Map<String, String> ofsParams = new LinkedHashMap<>(baseParams);
            ofsParams.put("fs_div", FS_DIV_SEPARATE);
            ApiCallResult ofsResult = callJson(FN_SINGL_ACNT_ALL_ENDPOINT, ofsParams);
            apiCalls += ofsResult.apiCalls();
            if (verboseApiLogging) {
                log.debug("[OpenDartAnnualClient] response payload. type={} stockCode={} fiscalYear={} reportCode={} fsDiv={} payload={}",
                        logType, stockCode, fiscalYear, reportCode, FS_DIV_SEPARATE, toPayload(ofsResult.root()));
            }
            if (isSuccess(ofsResult.root())) {
                StatementData parsed = parseStatement(readList(ofsResult.root()));
                log.debug("[OpenDartAnnualClient] parsed. type={} stockCode={} fiscalYear={} reportCode={} source={} values={}",
                        logType, stockCode, fiscalYear, reportCode, FS_DIV_SEPARATE, summarizeStatement(parsed));
                return new StatementFetchResult(parsed, apiCalls);
            }
        }

        log.debug("[OpenDartAnnualClient] parsed. type={} stockCode={} fiscalYear={} reportCode={} values=empty",
                logType, stockCode, fiscalYear, reportCode);
        return new StatementFetchResult(StatementData.empty(), apiCalls);
    }

    public PerShareFetchResult fetchAnnualPerShare(String stockCode, int fiscalYear) {
        return fetchAnnualPerShare(stockCode, fiscalYear, false);
    }

    public PerShareFetchResult fetchAnnualPerShare(String stockCode, int fiscalYear, boolean verboseApiLogging) {
        return fetchPerShare(stockCode, fiscalYear, REPORT_CODE_ANNUAL, "annual-per-share", verboseApiLogging);
    }

    public PerShareFetchResult fetchHalfYearPerShare(String stockCode, int fiscalYear) {
        return fetchHalfYearPerShare(stockCode, fiscalYear, false);
    }

    public PerShareFetchResult fetchHalfYearPerShare(String stockCode, int fiscalYear, boolean verboseApiLogging) {
        return fetchPerShare(stockCode, fiscalYear, REPORT_CODE_HALF_YEAR, "half-year-per-share", verboseApiLogging);
    }

    private PerShareFetchResult fetchPerShare(
            String stockCode,
            int fiscalYear,
            String reportCode,
            String logType,
            boolean verboseApiLogging) {
        if (!isEnabled()) {
            return new PerShareFetchResult(PerShareData.empty(), 0);
        }

        log.debug("[OpenDartAnnualClient] request start. type={} stockCode={} fiscalYear={} reportCode={}",
                logType, stockCode, fiscalYear, reportCode);
        CorpCodeResolveResult corpCodeResolveResult = resolveCorpCode(stockCode);
        int apiCalls = corpCodeResolveResult.apiCalls();
        String corpCode = corpCodeResolveResult.corpCode();
        if (!StringUtils.hasText(corpCode)) {
            log.debug("[OpenDartAnnualClient] request skip. type={} stockCode={} fiscalYear={} reportCode={} reason=corp_code_not_found",
                    logType, stockCode, fiscalYear, reportCode);
            return new PerShareFetchResult(PerShareData.empty(), apiCalls);
        }

        List<JsonNode> rows = new ArrayList<>();
        for (String idxClassCode : List.of(IDX_CLASS_PER_SHARE, IDX_CLASS_DIVIDEND)) {
            Map<String, String> params = new LinkedHashMap<>();
            params.put("crtfc_key", openDartProperties.getApiKey().trim());
            params.put("corp_code", corpCode);
            params.put("bsns_year", String.valueOf(fiscalYear));
            params.put("reprt_code", reportCode);
            params.put("idx_cl_code", idxClassCode);

            ApiCallResult result = callJson(FN_CMPNY_INDX_ENDPOINT, params);
            apiCalls += result.apiCalls();
            if (verboseApiLogging) {
                log.debug("[OpenDartAnnualClient] response payload. type={} stockCode={} fiscalYear={} reportCode={} idxClass={} payload={}",
                        logType, stockCode, fiscalYear, reportCode, idxClassCode, toPayload(result.root()));
            }
            if (isSuccess(result.root())) {
                rows.addAll(readList(result.root()));
            }
        }

        PerShareData parsed = parsePerShare(rows);

        Map<String, String> dividendParams = new LinkedHashMap<>();
        dividendParams.put("crtfc_key", openDartProperties.getApiKey().trim());
        dividendParams.put("corp_code", corpCode);
        dividendParams.put("bsns_year", String.valueOf(fiscalYear));
        dividendParams.put("reprt_code", reportCode);
        ApiCallResult dividendResult = callJson(ALOT_MATTER_ENDPOINT, dividendParams);
        apiCalls += dividendResult.apiCalls();
        if (verboseApiLogging) {
            log.debug("[OpenDartAnnualClient] response payload. type={} stockCode={} fiscalYear={} reportCode={} source=alotMatter payload={}",
                    logType, stockCode, fiscalYear, reportCode, toPayload(dividendResult.root()));
        }
        if (isSuccess(dividendResult.root())) {
            parsed = mergeDividendFromAlotMatter(parsed, readList(dividendResult.root()));
        }

        log.debug("[OpenDartAnnualClient] parsed. type={} stockCode={} fiscalYear={} reportCode={} values={}",
                logType, stockCode, fiscalYear, reportCode, summarizePerShare(parsed));
        return new PerShareFetchResult(parsed, apiCalls);
    }

    private CorpCodeResolveResult resolveCorpCode(String stockCode) {
        if (!StringUtils.hasText(stockCode)) {
            return new CorpCodeResolveResult(null, 0);
        }
        int apiCalls = ensureCorpCodeCache();
        return new CorpCodeResolveResult(corpCodeByStockCode.get(stockCode.trim()), apiCalls);
    }

    private int ensureCorpCodeCache() {
        Instant now = Instant.now();
        if (!corpCodeByStockCode.isEmpty() && now.isBefore(corpCodeLoadedAt.plus(CORP_CODE_CACHE_TTL))) {
            return 0;
        }

        synchronized (corpCodeLock) {
            now = Instant.now();
            if (!corpCodeByStockCode.isEmpty() && now.isBefore(corpCodeLoadedAt.plus(CORP_CODE_CACHE_TTL))) {
                return 0;
            }
            return reloadCorpCodeCache();
        }
    }

    private int reloadCorpCodeCache() {
        Map<String, String> params = Map.of("crtfc_key", openDartProperties.getApiKey().trim());
        ApiBinaryCallResult response = callBinary(CORP_CODE_ENDPOINT, params);
        int apiCalls = response.apiCalls();
        try {
            if (response.body() == null || response.body().length == 0) {
                corpCodeLoadedAt = Instant.now();
                return apiCalls;
            }

            Map<String, String> parsed = parseCorpCodeMap(response.body());
            if (!parsed.isEmpty()) {
                corpCodeByStockCode = Map.copyOf(parsed);
                log.info("[OpenDartAnnualClient] corpCode cache reloaded. mappedStockCodes={}", parsed.size());
            }
        } catch (Exception e) {
            log.warn("[OpenDartAnnualClient] corpCode parse failed. message={}", e.getMessage());
        } finally {
            corpCodeLoadedAt = Instant.now();
        }
        return apiCalls;
    }

    private Map<String, String> parseCorpCodeMap(byte[] zippedBody) throws Exception {
        byte[] xmlBytes = extractCorpCodeXml(zippedBody);
        if (xmlBytes == null || xmlBytes.length == 0) {
            return Map.of();
        }

        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        factory.setExpandEntityReferences(false);
        factory.setXIncludeAware(false);
        DocumentBuilder builder = factory.newDocumentBuilder();
        Document document = builder.parse(new InputSource(new InputStreamReader(new ByteArrayInputStream(xmlBytes))));

        NodeList nodes = document.getElementsByTagName("list");
        Map<String, String> map = new HashMap<>();
        for (int i = 0; i < nodes.getLength(); i++) {
            Node node = nodes.item(i);
            if (node.getNodeType() != Node.ELEMENT_NODE) {
                continue;
            }
            Element element = (Element) node;
            String stockCode = textOf(element, "stock_code");
            String corpCode = textOf(element, "corp_code");
            if (StringUtils.hasText(stockCode) && StringUtils.hasText(corpCode)) {
                map.put(stockCode.trim(), corpCode.trim());
            }
        }
        return map;
    }

    private byte[] extractCorpCodeXml(byte[] zippedBody) throws Exception {
        try (ZipInputStream zipInputStream = new ZipInputStream(new ByteArrayInputStream(zippedBody))) {
            ZipEntry entry;
            while ((entry = zipInputStream.getNextEntry()) != null) {
                if ("CORPCODE.xml".equalsIgnoreCase(entry.getName())) {
                    return zipInputStream.readAllBytes();
                }
            }
        }
        return null;
    }

    private String textOf(Element element, String tagName) {
        NodeList nodeList = element.getElementsByTagName(tagName);
        if (nodeList.getLength() == 0) {
            return "";
        }
        Node node = nodeList.item(0);
        return node == null ? "" : node.getTextContent();
    }

    private ApiCallResult callJson(String endpoint, Map<String, String> params) {
        openDartRateLimiter.acquire();
        String url = buildUrl(endpoint, params);
        try {
            String body = restClient.get()
                    .uri(url)
                    .retrieve()
                    .body(String.class);
            if (!StringUtils.hasText(body)) {
                log.debug("[OpenDartAnnualClient] response. endpoint={} status=empty_body", endpoint);
                return new ApiCallResult(null, 1);
            }
            JsonNode root = objectMapper.readTree(body);
            JsonNode listNode = root.path("list");
            int rowCount = listNode.isArray() ? listNode.size() : 0;
            log.debug("[OpenDartAnnualClient] response. endpoint={} status={} rows={} message={}",
                    endpoint,
                    root.path("status").asText(""),
                    rowCount,
                    root.path("message").asText(""));
            return new ApiCallResult(root, 1);
        } catch (Exception e) {
            log.warn("[OpenDartAnnualClient] request failed. endpoint={} url={} message={}",
                    endpoint, url, e.getMessage());
            return new ApiCallResult(null, 1);
        }
    }

    private ApiBinaryCallResult callBinary(String endpoint, Map<String, String> params) {
        openDartRateLimiter.acquire();
        String url = buildUrl(endpoint, params);
        try {
            byte[] body = restClient.get()
                    .uri(url)
                    .retrieve()
                    .body(byte[].class);
            log.debug("[OpenDartAnnualClient] response. endpoint={} bytes={}", endpoint, body == null ? 0 : body.length);
            return new ApiBinaryCallResult(body, 1);
        } catch (Exception e) {
            log.warn("[OpenDartAnnualClient] binary request failed. endpoint={} url={} message={}",
                    endpoint, url, e.getMessage());
            return new ApiBinaryCallResult(null, 1);
        }
    }

    private String buildUrl(String endpoint, Map<String, String> params) {
        String baseUrl = openDartProperties.getBaseUrl();
        String normalizedBaseUrl = baseUrl.endsWith("/")
                ? baseUrl.substring(0, baseUrl.length() - 1)
                : baseUrl;

        UriComponentsBuilder builder = UriComponentsBuilder.fromUriString(normalizedBaseUrl + endpoint);
        for (Map.Entry<String, String> entry : params.entrySet()) {
            if (StringUtils.hasText(entry.getValue())) {
                builder.queryParam(entry.getKey(), entry.getValue().trim());
            }
        }
        return builder.build().toUriString();
    }

    private boolean isSuccess(JsonNode root) {
        return root != null && STATUS_OK.equals(root.path("status").asText(""));
    }

    private boolean isNoData(JsonNode root) {
        return root != null && STATUS_NO_DATA.equals(root.path("status").asText(""));
    }

    private List<JsonNode> readList(JsonNode root) {
        if (root == null || root.isNull()) {
            return List.of();
        }
        JsonNode listNode = root.path("list");
        if (!listNode.isArray()) {
            return List.of();
        }

        List<JsonNode> rows = new ArrayList<>();
        listNode.forEach(rows::add);
        return rows;
    }

    private StatementData parseStatement(List<JsonNode> rows) {
        List<AccountRow> accountRows = new ArrayList<>();
        for (JsonNode row : rows) {
            BigDecimal amount = parseDecimal(row.path("thstrm_amount").asText(""));
            if (amount == null) {
                continue;
            }
            accountRows.add(new AccountRow(
                    row.path("account_nm").asText(""),
                    row.path("account_id").asText(""),
                    amount));
        }

        BigDecimal revenue = firstNonNull(
                pickByAccountId(accountRows, "ifrs-full_Revenue"),
                pickByAccountName(accountRows, "매출액", "수익(매출액)", "영업수익"));

        BigDecimal operatingIncome = firstNonNull(
                pickByAccountId(accountRows, "ifrs-full_OperatingProfitLoss"),
                pickByAccountName(accountRows, "영업이익", "영업이익(손실)"));

        BigDecimal netIncome = firstNonNull(
                pickByAccountId(accountRows, "ifrs-full_ProfitLoss"),
                pickByAccountName(accountRows, "당기순이익", "당기순이익(손실)"));

        BigDecimal depreciationAmortization = firstNonNull(
                pickByAccountId(accountRows,
                        "ifrs-full_DepreciationAndAmortisationExpense",
                        "ifrs-full_DepreciationExpense",
                        "ifrs-full_DepreciationAmortisationAndImpairmentExpense"),
                pickByAccountName(accountRows,
                        "감가상각비",
                        "감가상각 및 상각비",
                        "감가상각비및무형자산상각비",
                        "유무형자산상각비",
                        "감가상각비와무형자산상각비",
                        "감가상각비및상각비"),
                pickByAccountNameContains(accountRows, "감가상각", "상각비"));

        BigDecimal totalAssets = firstNonNull(
                pickByAccountId(accountRows, "ifrs-full_Assets"),
                pickByAccountName(accountRows, "자산총계"));

        BigDecimal totalLiabilities = firstNonNull(
                pickByAccountId(accountRows, "ifrs-full_Liabilities"),
                pickByAccountName(accountRows, "부채총계"));

        BigDecimal totalEquity = firstNonNull(
                pickByAccountId(accountRows, "ifrs-full_Equity"),
                pickByAccountName(accountRows, "자본총계"));

        BigDecimal cash = firstNonNull(
                pickByAccountId(accountRows, "ifrs-full_CashAndCashEquivalents"),
                pickByAccountName(accountRows, "현금및현금성자산", "현금 및 현금성자산"),
                pickByAccountNameContains(accountRows, "현금및현금성자산", "현금성자산"));

        return new StatementData(
                revenue,
                operatingIncome,
                netIncome,
                depreciationAmortization,
                totalAssets,
                totalLiabilities,
                totalEquity,
                cash);
    }

    private PerShareData parsePerShare(List<JsonNode> rows) {
        BigDecimal eps = null;
        BigDecimal bps = null;
        BigDecimal cps = null;
        BigDecimal sps = null;
        BigDecimal dps = null;
        BigDecimal dividendYieldPct = null;
        BigDecimal payoutRatioPct = null;

        for (JsonNode row : rows) {
            String idxName = normalizeText(row.path("idx_nm").asText(""));
            BigDecimal idxValue = parseDecimal(row.path("idx_val").asText(""));
            if (!StringUtils.hasText(idxName) || idxValue == null) {
                continue;
            }

            if (eps == null && containsAny(idxName, "주당순이익", "기본주당이익", "주당이익")) {
                eps = idxValue;
                continue;
            }
            if (bps == null && containsAny(idxName, "주당순자산", "주당순자산가치")) {
                bps = idxValue;
                continue;
            }
            if (cps == null && containsAny(idxName, "주당현금흐름")) {
                cps = idxValue;
                continue;
            }
            if (sps == null && containsAny(idxName, "주당매출")) {
                sps = idxValue;
                continue;
            }
            if (dps == null && containsAny(idxName, "주당배당금", "주당현금배당금")) {
                dps = idxValue;
                continue;
            }
            if (dividendYieldPct == null && containsAny(idxName, "배당수익률", "현금배당수익률")) {
                dividendYieldPct = idxValue;
                continue;
            }
            if (payoutRatioPct == null && containsAny(idxName, "배당성향", "현금배당성향")) {
                payoutRatioPct = idxValue;
            }
        }

        return new PerShareData(
                eps,
                bps,
                cps,
                sps,
                dps,
                dividendYieldPct,
                payoutRatioPct);
    }

    private PerShareData mergeDividendFromAlotMatter(PerShareData current, List<JsonNode> rows) {
        BigDecimal dps = current.dps();
        BigDecimal dividendYieldPct = current.dividendYieldPct();
        BigDecimal payoutRatioPct = current.payoutRatioPct();

        for (JsonNode row : rows) {
            String se = normalizeText(row.path("se").asText(""));
            String stockKind = normalizeText(row.path("stock_knd").asText(""));
            if (!isCommonStockOrUnspecified(stockKind)) {
                continue;
            }

            BigDecimal thstrm = parseDecimal(row.path("thstrm").asText(""));
            if (thstrm == null) {
                continue;
            }

            if (dps == null && containsAny(se, "주당현금배당금", "주당배당금")) {
                dps = thstrm;
                continue;
            }
            if (dividendYieldPct == null && containsAny(se, "현금배당수익률", "배당수익률")) {
                dividendYieldPct = thstrm;
                continue;
            }
            if (payoutRatioPct == null && containsAny(se, "현금배당성향", "배당성향")) {
                payoutRatioPct = thstrm;
            }
        }

        return new PerShareData(
                current.eps(),
                current.bps(),
                current.cps(),
                current.sps(),
                dps,
                dividendYieldPct,
                payoutRatioPct);
    }

    private boolean isCommonStockOrUnspecified(String stockKind) {
        return !StringUtils.hasText(stockKind)
                || containsAny(stockKind, "보통주", "common");
    }

    private boolean containsAny(String normalizedText, String... keywords) {
        if (!StringUtils.hasText(normalizedText)) {
            return false;
        }
        for (String keyword : keywords) {
            if (!StringUtils.hasText(keyword)) {
                continue;
            }
            if (normalizedText.contains(normalizeText(keyword))) {
                return true;
            }
        }
        return false;
    }

    private BigDecimal pickByAccountId(List<AccountRow> rows, String... accountIds) {
        for (String accountId : accountIds) {
            if (!StringUtils.hasText(accountId)) {
                continue;
            }
            String normalizedAccountId = normalizeText(accountId);
            for (AccountRow row : rows) {
                if (normalizeText(row.accountId()).equalsIgnoreCase(normalizedAccountId)) {
                    return row.amount();
                }
            }
        }
        return null;
    }

    private BigDecimal pickByAccountName(List<AccountRow> rows, String... accountNames) {
        for (String accountName : accountNames) {
            if (!StringUtils.hasText(accountName)) {
                continue;
            }
            String normalizedAccountName = normalizeText(accountName);
            for (AccountRow row : rows) {
                if (normalizeText(row.accountName()).equals(normalizedAccountName)) {
                    return row.amount();
                }
            }
        }
        return null;
    }

    private BigDecimal pickByAccountNameContains(List<AccountRow> rows, String... keywords) {
        for (String keyword : keywords) {
            if (!StringUtils.hasText(keyword)) {
                continue;
            }
            String normalizedKeyword = normalizeText(keyword);
            for (AccountRow row : rows) {
                if (normalizeText(row.accountName()).contains(normalizedKeyword)) {
                    return row.amount();
                }
            }
        }
        return null;
    }

    private BigDecimal firstNonNull(BigDecimal... values) {
        for (BigDecimal value : values) {
            if (value != null) {
                return value;
            }
        }
        return null;
    }

    private String normalizeText(String text) {
        if (text == null) {
            return "";
        }
        return text.replaceAll("\\s+", "")
                .trim()
                .toLowerCase(Locale.ROOT);
    }

    private BigDecimal parseDecimal(String raw) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }

        String normalized = raw.trim()
                .replace(",", "")
                .replace("%", "")
                .replaceAll("[^0-9.()\\-]", "");

        if (!StringUtils.hasText(normalized) || "-".equals(normalized)) {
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

    private String summarizeStatement(StatementData data) {
        if (data == null) {
            return "null";
        }
        return "revenue=" + data.revenue()
                + ", operatingIncome=" + data.operatingIncome()
                + ", netIncome=" + data.netIncome()
                + ", depreciationAmortization=" + data.depreciationAmortization()
                + ", totalAssets=" + data.totalAssets()
                + ", totalLiabilities=" + data.totalLiabilities()
                + ", totalEquity=" + data.totalEquity()
                + ", cash=" + data.cash();
    }

    private String summarizePerShare(PerShareData data) {
        if (data == null) {
            return "null";
        }
        return "eps=" + data.eps()
                + ", bps=" + data.bps()
                + ", cps=" + data.cps()
                + ", sps=" + data.sps()
                + ", dps=" + data.dps()
                + ", dividendYieldPct=" + data.dividendYieldPct()
                + ", payoutRatioPct=" + data.payoutRatioPct();
    }

    private String toPayload(JsonNode root) {
        return root == null ? "null" : root.toString();
    }

    public record StatementFetchResult(StatementData data, int apiCalls) {
    }

    public record PerShareFetchResult(PerShareData data, int apiCalls) {
    }

    public record StatementData(
            BigDecimal revenue,
            BigDecimal operatingIncome,
            BigDecimal netIncome,
            BigDecimal depreciationAmortization,
            BigDecimal totalAssets,
            BigDecimal totalLiabilities,
            BigDecimal totalEquity,
            BigDecimal cash) {
        public static StatementData empty() {
            return new StatementData(null, null, null, null, null, null, null, null);
        }
    }

    public record PerShareData(
            BigDecimal eps,
            BigDecimal bps,
            BigDecimal cps,
            BigDecimal sps,
            BigDecimal dps,
            BigDecimal dividendYieldPct,
            BigDecimal payoutRatioPct) {
        public static PerShareData empty() {
            return new PerShareData(null, null, null, null, null, null, null);
        }
    }

    private record CorpCodeResolveResult(String corpCode, int apiCalls) {
    }

    private record ApiCallResult(JsonNode root, int apiCalls) {
    }

    private record ApiBinaryCallResult(byte[] body, int apiCalls) {
    }

    private record AccountRow(String accountName, String accountId, BigDecimal amount) {
    }
}
