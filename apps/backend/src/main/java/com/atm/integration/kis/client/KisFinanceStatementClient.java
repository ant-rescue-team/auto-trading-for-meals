package com.atm.integration.kis.client;

import com.atm.integration.kis.auth.KisTokenManager;
import com.atm.integration.kis.config.KisProperties;
import com.atm.integration.kis.support.KisRateLimiter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisFinanceStatementClient {

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final KisRateLimiter kisRateLimiter;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public FinanceRows fetchAnnualBalanceSheet(String stockCode) {
        return fetchAnnualBalanceSheet(stockCode, false);
    }

    public FinanceRows fetchAnnualBalanceSheet(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/balance-sheet", "FHKST66430100", "0", verboseApiLogging);
    }

    public FinanceRows fetchQuarterlyBalanceSheet(String stockCode) {
        return fetchQuarterlyBalanceSheet(stockCode, false);
    }

    public FinanceRows fetchQuarterlyBalanceSheet(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/balance-sheet", "FHKST66430100", "1", verboseApiLogging);
    }

    public FinanceRows fetchAnnualIncomeStatement(String stockCode) {
        return fetchAnnualIncomeStatement(stockCode, false);
    }

    public FinanceRows fetchAnnualIncomeStatement(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/income-statement", "FHKST66430200", "0", verboseApiLogging);
    }

    public FinanceRows fetchQuarterlyIncomeStatement(String stockCode) {
        return fetchQuarterlyIncomeStatement(stockCode, false);
    }

    public FinanceRows fetchQuarterlyIncomeStatement(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/income-statement", "FHKST66430200", "1", verboseApiLogging);
    }

    public FinanceRows fetchAnnualFinancialRatio(String stockCode) {
        return fetchAnnualFinancialRatio(stockCode, false);
    }

    public FinanceRows fetchAnnualFinancialRatio(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/financial-ratio", "FHKST66430300", "0", verboseApiLogging);
    }

    public FinanceRows fetchQuarterlyFinancialRatio(String stockCode) {
        return fetchQuarterlyFinancialRatio(stockCode, false);
    }

    public FinanceRows fetchQuarterlyFinancialRatio(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/financial-ratio", "FHKST66430300", "1", verboseApiLogging);
    }

    public FinanceRows fetchAnnualOtherMajorRatios(String stockCode) {
        return fetchAnnualOtherMajorRatios(stockCode, false);
    }

    public FinanceRows fetchAnnualOtherMajorRatios(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/other-major-ratios", "FHKST66430500", "0", verboseApiLogging);
    }

    public FinanceRows fetchQuarterlyOtherMajorRatios(String stockCode) {
        return fetchQuarterlyOtherMajorRatios(stockCode, false);
    }

    public FinanceRows fetchQuarterlyOtherMajorRatios(String stockCode, boolean verboseApiLogging) {
        return fetchRows(stockCode, "/uapi/domestic-stock/v1/finance/other-major-ratios", "FHKST66430500", "1", verboseApiLogging);
    }

    private FinanceRows fetchRows(String stockCode, String endpoint, String trId, String divClsCode, boolean verboseApiLogging) {
        List<Map<String, String>> merged = new ArrayList<>();
        String trCont = null;
        int apiCalls = 0;
        int pageGuard = 0;

        while (true) {
            try {
                kisRateLimiter.acquire();

                RestClient.RequestHeadersSpec<?> request = restClient.get()
                        .uri(kisProperties.getBaseUrl()
                                        + endpoint
                                        + "?FID_DIV_CLS_CODE={divClsCode}"
                                        + "&FID_COND_MRKT_DIV_CODE=J"
                                        + "&FID_INPUT_ISCD={code}",
                                divClsCode, stockCode)
                        .header("authorization", "Bearer " + tokenManager.getAccessToken())
                        .header("appkey", kisProperties.getKey())
                        .header("appsecret", kisProperties.getSecret())
                        .header("tr_id", trId);

                if (StringUtils.hasText(trCont)) {
                    request = request.header("tr_cont", trCont);
                }

                apiCalls++;
                ResponseEntity<String> response = request.retrieve().toEntity(String.class);
                String body = response.getBody();
                if (!StringUtils.hasText(body)) {
                    break;
                }

                JsonNode root = objectMapper.readTree(body);
                String rtCd = root.path("rt_cd").asText("");
                if (verboseApiLogging) {
                    log.debug("[KisFinanceStatementClient] response payload. symbol={} endpoint={} trId={} call={} payload={}",
                            stockCode,
                            endpoint,
                            trId,
                            apiCalls,
                            root.toString());
                }
                if (StringUtils.hasText(rtCd) && !"0".equals(rtCd)) {
                    log.warn("[KisFinanceStatementClient] KIS error code={} message={} symbol={} endpoint={}",
                            root.path("msg_cd").asText(""),
                            root.path("msg1").asText(""),
                            stockCode,
                            endpoint);
                    break;
                }

                mergeOutputRows(root.path("output"), merged);

                String nextTrCont = response.getHeaders().getFirst("tr_cont");
                if (!"M".equalsIgnoreCase(nextTrCont)) {
                    break;
                }

                trCont = "N";
                pageGuard++;
                if (pageGuard >= 10) {
                    log.warn("[KisFinanceStatementClient] page guard exceeded. symbol={} endpoint={}", stockCode, endpoint);
                    break;
                }
            } catch (Exception e) {
                log.warn("[KisFinanceStatementClient] fetch failed. symbol={} endpoint={} message={}",
                        stockCode, endpoint, e.getMessage());
                break;
            }
        }

        return new FinanceRows(merged, apiCalls);
    }

    private void mergeOutputRows(JsonNode outputNode, List<Map<String, String>> out) {
        if (outputNode == null || outputNode.isNull()) {
            return;
        }

        if (outputNode.isArray()) {
            outputNode.forEach(row -> {
                if (row.isObject()) {
                    out.add(toLowercaseMap(row));
                }
            });
            return;
        }

        if (outputNode.isObject()) {
            out.add(toLowercaseMap(outputNode));
        }
    }

    private Map<String, String> toLowercaseMap(JsonNode objectNode) {
        Map<String, String> row = new HashMap<>();
        objectNode.fields().forEachRemaining(entry ->
                row.put(entry.getKey().toLowerCase(Locale.ROOT), entry.getValue().asText("")));
        return row;
    }

    public record FinanceRows(List<Map<String, String>> rows, int apiCalls) {
    }
}
