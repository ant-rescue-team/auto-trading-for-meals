package com.atm.integration.kis.client;

import com.atm.integration.kis.auth.KisTokenManager;
import com.atm.integration.kis.config.KisProperties;
import com.atm.integration.kis.dto.response.KisMinutePriceItem;
import com.atm.integration.kis.dto.response.KisMinutePriceResponse;
import com.atm.integration.kis.support.KisRateLimiter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisMinutePriceClient {

    private static final String TR_ID = "FHKST03010230";
    private static final DateTimeFormatter HHMMSS = DateTimeFormatter.ofPattern("HHmmss");

    private final KisProperties kisProperties;
    private final KisTokenManager tokenManager;
    private final KisRateLimiter kisRateLimiter;
    private final RestClient restClient;

    public List<KisMinutePriceItem> getDailyMinutePrices(String stockCode, String inputDate) {
        String cursorHour = "153000";
        String previousOldest = null;
        List<KisMinutePriceItem> merged = new ArrayList<>();

        for (int page = 0; page < 20; page++) {
            List<KisMinutePriceItem> pageItems = requestPage(stockCode, inputDate, cursorHour);
            if (pageItems.isEmpty()) {
                break;
            }

            merged.addAll(pageItems);

            String oldest = pageItems.stream()
                    .map(KisMinutePriceItem::getStckCntgHour)
                    .map(this::normalizeTime)
                    .filter(Objects::nonNull)
                    .min(String::compareTo)
                    .orElse(null);

            if (oldest == null || oldest.compareTo("090000") <= 0 || oldest.equals(previousOldest)) {
                break;
            }

            previousOldest = oldest;
            String nextCursor = minusOneMinute(oldest);
            if (nextCursor == null || nextCursor.compareTo("090000") < 0) {
                break;
            }

            cursorHour = nextCursor;
        }

        return merged;
    }

    private List<KisMinutePriceItem> requestPage(String stockCode, String inputDate, String inputHour) {
        kisRateLimiter.acquire();

        KisMinutePriceResponse response = restClient.get()
                .uri(kisProperties.getBaseUrl()
                        + "/uapi/domestic-stock/v1/quotations/inquire-time-dailychartprice"
                        + "?FID_COND_MRKT_DIV_CODE=J"
                        + "&FID_INPUT_ISCD={code}"
                        + "&FID_INPUT_HOUR_1={hour}"
                        + "&FID_INPUT_DATE_1={date}"
                        + "&FID_PW_DATA_INCU_YN=Y"
                        + "&FID_FAKE_TICK_INCU_YN=",
                        stockCode, inputHour, inputDate)
                .header("authorization", "Bearer " + tokenManager.getAccessToken())
                .header("appkey", kisProperties.getKey())
                .header("appsecret", kisProperties.getSecret())
                .header("tr_id", TR_ID)
                .retrieve()
                .body(KisMinutePriceResponse.class);

        if (response == null || response.getOutput2() == null) {
            return new ArrayList<>();
        }

        if (!"0".equals(response.getRt_cd())) {
            log.warn("[KisMinutePriceClient] KIS error code={} message={} symbol={} date={} hour={}",
                    response.getMsg_cd(), response.getMsg1(), stockCode, inputDate, inputHour);
            return new ArrayList<>();
        }

        return response.getOutput2();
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

        try {
            LocalTime.parse(digits, HHMMSS);
            return digits;
        } catch (Exception e) {
            return null;
        }
    }

    private String minusOneMinute(String hhmmss) {
        try {
            LocalTime time = LocalTime.parse(hhmmss, HHMMSS).minusMinutes(1);
            return time.format(HHMMSS);
        } catch (Exception e) {
            return null;
        }
    }
}