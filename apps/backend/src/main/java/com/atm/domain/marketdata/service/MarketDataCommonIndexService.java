package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.MarketDataCommonSymbols;
import com.atm.domain.marketdata.entity.IndexCandle;
import com.atm.domain.marketdata.repository.IndexCandleRepository;
import com.atm.integration.kis.client.KisIndexDailyPriceClient;
import com.atm.integration.kis.dto.response.KisIndexDailyPriceItem;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class MarketDataCommonIndexService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final int DAILY_CHUNK_DAYS = 45;

    private final KisIndexDailyPriceClient kisIndexDailyPriceClient;
    private final IndexCandleRepository indexCandleRepository;

    public List<CommonIndexDailyFetchResult> ensureCommonIndexDailyCandles(LocalDate fromDate, LocalDate toDate) {
        return List.of(
                ensureCommonIndexDailyCandles(MarketDataCommonSymbols.KOSPI, fromDate, toDate),
                ensureCommonIndexDailyCandles(MarketDataCommonSymbols.KOSDAQ, fromDate, toDate)
        );
    }

    public record CommonIndexDailyFetchResult(
            String indexName,
            String code,
            String status,
            int saved,
            String fromDate,
            String toDate,
            String message
    ) {
    }

    private CommonIndexDailyFetchResult ensureCommonIndexDailyCandles(String indexName, LocalDate fromDate, LocalDate toDate) {
        Optional<String> maybeIndexCode = MarketDataCommonSymbols.resolveIndexCode(indexName);
        if (maybeIndexCode.isEmpty()) {
            log.warn("[MarketDataCommonIndexService] common index code missing. indexName={}", indexName);
            return new CommonIndexDailyFetchResult(
                    indexName,
                    null,
                    "FAILED",
                    0,
                    fromDate.toString(),
                    toDate.toString(),
                    "common index code missing"
            );
        }

        Instant fromInclusive = fromDate.atStartOfDay(KST).toInstant();
        Instant toExclusive = toDate.plusDays(1).atStartOfDay(KST).toInstant();
        if (hasCoveredRange(indexName, fromInclusive, toExclusive)) {
            log.info("[MarketDataCommonIndexService] common index candles already exist. indexName={} code={} range={}~{}",
                    indexName, maybeIndexCode.get(), fromDate, toDate);
            return new CommonIndexDailyFetchResult(
                    indexName,
                    maybeIndexCode.get(),
                    "SKIPPED",
                    0,
                    fromDate.toString(),
                    toDate.toString(),
                    "daily candles already exist"
            );
        }

        try {
            List<KisIndexDailyPriceItem> items = fetchDailyItemsByChunks(maybeIndexCode.get(), fromDate, toDate);

            if (items.isEmpty()) {
                log.warn("[MarketDataCommonIndexService] empty response code={} timeframe=D range={}~{}",
                        maybeIndexCode.get(), fromDate, toDate);
                return new CommonIndexDailyFetchResult(
                        indexName,
                        maybeIndexCode.get(),
                        "FAILED",
                        0,
                        fromDate.toString(),
                        toDate.toString(),
                        "empty response"
                );
            }

            List<KisIndexDailyPriceItem> validItems = new ArrayList<>();
            for (KisIndexDailyPriceItem item : items) {
                if (!isValidDate(item.getStckBsopDate()) || !isValidNumber(item.getBstpNmixPrpr())) {
                    continue;
                }
                validItems.add(item);
            }

            if (validItems.isEmpty()) {
                log.warn("[MarketDataCommonIndexService] no valid rows code={} timeframe=D range={}~{}",
                        maybeIndexCode.get(), fromDate, toDate);
                return new CommonIndexDailyFetchResult(
                        indexName,
                        maybeIndexCode.get(),
                        "FAILED",
                        0,
                        fromDate.toString(),
                        toDate.toString(),
                        "no valid rows"
                );
            }

            validItems.sort(Comparator.comparing(
                    (KisIndexDailyPriceItem item) -> LocalDate.parse(item.getStckBsopDate(), DATE_FMT)).reversed());

            List<IndexCandle> candles = new ArrayList<>(validItems.size());
            for (KisIndexDailyPriceItem item : validItems) {
                LocalDate tradeDate = LocalDate.parse(item.getStckBsopDate(), DATE_FMT);
                candles.add(IndexCandle.builder()
                        .indexName(indexName)
                        .indexCode(maybeIndexCode.get())
                        .ts(tradeDate.atStartOfDay(KST).toInstant())
                        .open(parseDouble(item.getBstpNmixOprc()))
                        .high(parseDouble(item.getBstpNmixHgpr()))
                        .low(parseDouble(item.getBstpNmixLwpr()))
                        .close(parseDouble(item.getBstpNmixPrpr()))
                        .adjClose(parseDouble(item.getBstpNmixPrpr()))
                        .volume(parseDouble(item.getAcmlVol()))
                        .tradeValue(parseDouble(item.getAcmlTrPbmn()))
                        .build());
            }

            indexCandleRepository.saveAll(candles);
            log.info("[MarketDataCommonIndexService] common index candles fetched. indexName={} code={} range={}~{} saved={}",
                    indexName, maybeIndexCode.get(), fromDate, toDate, candles.size());
            return new CommonIndexDailyFetchResult(
                    indexName,
                    maybeIndexCode.get(),
                    "SAVED",
                    candles.size(),
                    fromDate.toString(),
                    toDate.toString(),
                    null
            );
        } catch (Exception e) {
            log.warn("[MarketDataCommonIndexService] common index fetch failed. indexName={} code={} range={}~{} message={}",
                    indexName, maybeIndexCode.get(), fromDate, toDate, e.getMessage());
            return new CommonIndexDailyFetchResult(
                    indexName,
                    maybeIndexCode.get(),
                    "FAILED",
                    0,
                    fromDate.toString(),
                    toDate.toString(),
                    e.getMessage()
            );
        }
    }

    private boolean isValidDate(String value) {
        if (value == null || value.length() != 8) {
            return false;
        }
        try {
            LocalDate.parse(value, DATE_FMT);
            return true;
        } catch (Exception e) {
            return false;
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
            return null;
        }
        try {
            return Double.parseDouble(value.replace(",", ""));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private boolean hasCoveredRange(String indexName, Instant fromInclusive, Instant toExclusive) {
        Optional<IndexCandle> first = indexCandleRepository.findTopByIndexNameOrderByTsAsc(indexName);
        Optional<IndexCandle> last = indexCandleRepository.findTopByIndexNameOrderByTsDesc(indexName);
        if (first.isEmpty() || last.isEmpty()) {
            return false;
        }
        return !first.get().getTs().isAfter(fromInclusive) && last.get().getTs().isBefore(toExclusive);
    }

    private List<KisIndexDailyPriceItem> fetchDailyItemsByChunks(String indexCode, LocalDate fromDate, LocalDate toDate) {
        List<KisIndexDailyPriceItem> merged = new ArrayList<>();
        LocalDate cursor = fromDate;
        while (!cursor.isAfter(toDate)) {
            LocalDate chunkEnd = cursor.plusDays(DAILY_CHUNK_DAYS - 1L);
            if (chunkEnd.isAfter(toDate)) {
                chunkEnd = toDate;
            }

            merged.addAll(kisIndexDailyPriceClient.getPrices(
                    indexCode,
                    cursor.format(DATE_FMT),
                    chunkEnd.format(DATE_FMT),
                    "D"
            ));

            cursor = chunkEnd.plusDays(1);
        }
        return merged;
    }
}
