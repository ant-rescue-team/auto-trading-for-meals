package com.atm.integration.naver.client;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Component
public class NaverUniverseClient {

    private static final Pattern CODE_PATTERN = Pattern.compile("/item/main\\.naver\\?code=(\\d{6})");
    private static final Pattern PAGE_PATTERN = Pattern.compile("entryJongmok\\.naver\\?[^\"']*page=(\\d+)");

    private final RestClient restClient;

    @Value("${app.market-data.universe-sync.naver.enabled:true}")
    private boolean enabled;

    @Value("${app.market-data.universe-sync.naver.kospi200-url-template:https://finance.naver.com/sise/entryJongmok.naver?type=KPI200&page=%d}")
    private String kospi200UrlTemplate;

    @Value("${app.market-data.universe-sync.naver.max-pages:30}")
    private int maxPages;

    @Value("${app.market-data.universe-sync.naver.user-agent:Mozilla/5.0}")
    private String userAgent;

    public NaverUniverseClient(RestClient restClient) {
        this.restClient = restClient;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public List<String> fetchKospi200Codes(LocalDate baseDate) {
        if (!enabled) {
            return List.of();
        }

        try {
            String firstHtml = fetchPage(1);
            if (!StringUtils.hasText(firstHtml)) {
                log.warn("[NaverUniverseClient] empty first page. date={}", baseDate);
                return List.of();
            }

            int pageLimit = Math.max(1, Math.min(extractMaxPage(firstHtml), Math.max(1, maxPages)));
            LinkedHashSet<String> codes = new LinkedHashSet<>(extractCodes(firstHtml));

            for (int page = 2; page <= pageLimit; page++) {
                String html = fetchPage(page);
                codes.addAll(extractCodes(html));
            }

            List<String> result = List.copyOf(codes);
            log.info("[NaverUniverseClient] fetched KOSPI200 candidates. date={} pages={} codes={}",
                    baseDate, pageLimit, result.size());
            return result;
        } catch (RestClientResponseException e) {
            log.warn("[NaverUniverseClient] request failed. date={} status={} body={}",
                    baseDate, e.getStatusCode().value(), safe(e.getResponseBodyAsString()));
            return List.of();
        } catch (Exception e) {
            log.warn("[NaverUniverseClient] fetch failed. date={} message={}", baseDate, e.getMessage());
            return List.of();
        }
    }

    private String fetchPage(int page) {
        String url = String.format(kospi200UrlTemplate, page);
        return restClient.get()
                .uri(url)
                .header("User-Agent", userAgent)
                .retrieve()
                .body(String.class);
    }

    private List<String> extractCodes(String html) {
        if (!StringUtils.hasText(html)) {
            return List.of();
        }
        LinkedHashSet<String> codes = new LinkedHashSet<>();
        Matcher matcher = CODE_PATTERN.matcher(html);
        while (matcher.find()) {
            codes.add(matcher.group(1));
        }
        return List.copyOf(codes);
    }

    private int extractMaxPage(String html) {
        int max = 1;
        Matcher matcher = PAGE_PATTERN.matcher(html);
        while (matcher.find()) {
            max = Math.max(max, Integer.parseInt(matcher.group(1)));
        }
        return max;
    }

    private String safe(String body) {
        if (!StringUtils.hasText(body)) {
            return "empty";
        }
        String trimmed = body.trim();
        return trimmed.length() > 120 ? trimmed.substring(0, 120) : trimmed;
    }
}
