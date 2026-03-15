package com.atm.integration.krx.client;

import com.atm.integration.krx.config.KrxOpenApiProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Component
@RequiredArgsConstructor
public class KrxOpenApiUniverseClient {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.BASIC_ISO_DATE;

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final KrxOpenApiProperties properties;

    public boolean isEnabled() {
        return properties.isEnabled();
    }

    public List<String> fetchKospi200Codes(LocalDate baseDate) {
        return fetchCodes("KOSPI200", properties.getKospi200Url(), baseDate);
    }

    public List<String> fetchKrx300Codes(LocalDate baseDate) {
        return fetchCodes("KRX300", properties.getKrx300Url(), baseDate);
    }

    private List<String> fetchCodes(String universeName, String rawUrl, LocalDate baseDate) {
        if (!properties.isEnabled()) {
            return List.of();
        }
        if (!StringUtils.hasText(properties.getAuthKey())) {
            log.warn("[KrxOpenApiUniverseClient] skipped {}. AUTH_KEY is empty.", universeName);
            return List.of();
        }
        if (!StringUtils.hasText(rawUrl)) {
            log.warn("[KrxOpenApiUniverseClient] skipped {}. endpoint url is empty.", universeName);
            return List.of();
        }

        String resolvedUrl = rawUrl.replace("{date}", baseDate.format(DATE_FMT));

        try {
            String responseBody = restClient.get()
                    .uri(resolvedUrl)
                    .header("AUTH_KEY", properties.getAuthKey().trim())
                    .retrieve()
                    .body(String.class);

            if (!StringUtils.hasText(responseBody)) {
                log.warn("[KrxOpenApiUniverseClient] empty response. universe={} url={}", universeName, resolvedUrl);
                return List.of();
            }

            JsonNode root = objectMapper.readTree(responseBody);
            String respCode = root.path("respCode").asText("");
            if (StringUtils.hasText(respCode) && !"0".equals(respCode)) {
                String respMsg = root.path("respMsg").asText("");
                log.warn("[KrxOpenApiUniverseClient] API error. universe={} respCode={} respMsg={}",
                        universeName, respCode, respMsg);
                return List.of();
            }

            Set<String> codeFieldSet = properties.getCodeFieldCandidates().stream()
                    .filter(StringUtils::hasText)
                    .map(field -> field.trim().toUpperCase(Locale.ROOT))
                    .collect(Collectors.toSet());

            LinkedHashSet<String> codes = new LinkedHashSet<>();
            collectCodes(root, codeFieldSet, codes);
            return List.copyOf(codes);
        } catch (Exception e) {
            log.error("[KrxOpenApiUniverseClient] fetch failed. universe={} url={} message={}",
                    universeName, resolvedUrl, e.getMessage(), e);
            return List.of();
        }
    }

    private void collectCodes(JsonNode node, Set<String> codeFieldSet, Set<String> out) {
        if (node == null || node.isNull()) {
            return;
        }

        if (node.isObject()) {
            node.fields().forEachRemaining(entry -> {
                String fieldName = entry.getKey();
                JsonNode valueNode = entry.getValue();
                if (valueNode.isValueNode()
                        && codeFieldSet.contains(fieldName.toUpperCase(Locale.ROOT))) {
                    String normalized = normalizeCode(valueNode.asText(""));
                    if (normalized != null) {
                        out.add(normalized);
                    }
                }
                collectCodes(valueNode, codeFieldSet, out);
            });
            return;
        }

        if (node.isArray()) {
            node.forEach(child -> collectCodes(child, codeFieldSet, out));
        }
    }

    private String normalizeCode(String raw) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }

        String trimmed = raw.trim();
        String digits = trimmed.replaceAll("[^0-9]", "");

        if (digits.length() == 6) {
            return digits;
        }

        if (trimmed.toUpperCase(Locale.ROOT).startsWith("KR") && digits.length() >= 7) {
            String fromIsin = digits.substring(1, 7);
            if (fromIsin.length() == 6) {
                return fromIsin;
            }
        }

        if (digits.length() > 6) {
            return digits.substring(digits.length() - 6);
        }

        return null;
    }
}
