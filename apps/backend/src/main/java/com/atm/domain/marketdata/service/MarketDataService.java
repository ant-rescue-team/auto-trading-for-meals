package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.dto.response.CandleDto;
import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.repository.CandleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class MarketDataService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final CandleRepository candleRepository;
    private final MarketDataFetchService marketDataFetchService;

    @Transactional
    public List<CandleDto> getCandles(Long symbolId, String timeframe) {
        log.info("[MarketDataService] Fetching {} candles for symbolId: {}", timeframe, symbolId);

        CandleTimeframe tf = mapTimeframe(timeframe);

        try {
            ensureTwoYearsIfEmpty(symbolId, tf);

            if (tf == CandleTimeframe.D) {
                backfillIfNeeded(symbolId);
            }
        } catch (IllegalArgumentException e) {
            log.warn("[MarketDataService] Candle seed/backfill skipped. symbolId={} timeframe={} reason={}",
                    symbolId, tf, e.getMessage());
        } catch (Exception e) {
            log.error("[MarketDataService] Candle seed/backfill failed. symbolId={} timeframe={}",
                    symbolId, tf, e);
        }

        List<Candle> candles = candleRepository.findBySymbolIdAndTimeframeOrderByTsDesc(symbolId, tf);

        return candles.stream()
                .map(CandleDto::fromEntity)
                .map(candle -> tf == CandleTimeframe.MIN ? sanitizeMinuteCandle(candle) : candle)
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(CandleDto::getTime))
                .collect(Collectors.toList());
    }

    private CandleDto sanitizeMinuteCandle(CandleDto candle) {
        if (candle == null) {
            return null;
        }

        double close = candle.getClose();
        if (close <= 0) {
            return null;
        }

        double open = candle.getOpen() > 0 ? candle.getOpen() : close;
        double high = candle.getHigh() > 0 ? candle.getHigh() : Math.max(open, close);
        double low = candle.getLow() > 0 ? candle.getLow() : Math.min(open, close);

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

        candle.setOpen(open);
        candle.setHigh(high);
        candle.setLow(low);
        candle.setClose(close);
        candle.setVolume(Math.max(0L, candle.getVolume()));
        return candle;
    }

    private void ensureTwoYearsIfEmpty(Long symbolId, CandleTimeframe timeframe) {
        if (timeframe == CandleTimeframe.MIN) {
            ensureRecentMinuteIfEmpty(symbolId);
            return;
        }

        boolean exists = candleRepository.findTopBySymbolIdAndTimeframeOrderByTsDesc(symbolId, timeframe).isPresent();
        if (exists) {
            return;
        }

        LocalDate toDate = LocalDate.now(KST);
        LocalDate fromDate = toDate.minusYears(2);

        log.info("[MarketDataService] No {} candles in DB. Seeding 2 years for symbolId={} ({} ~ {})",
                timeframe, symbolId, fromDate, toDate);
        marketDataFetchService.fetchBySymbolId(symbolId, fromDate, toDate);
    }

    private void ensureRecentMinuteIfEmpty(Long symbolId) {
        boolean exists = candleRepository.findTopBySymbolIdAndTimeframeOrderByTsDesc(symbolId, CandleTimeframe.MIN).isPresent();
        if (exists) {
            return;
        }

        log.info("[MarketDataService] No MIN candles in DB. Seeding recent 5 trading days for symbolId={}", symbolId);
        marketDataFetchService.fetchRecentMinuteBySymbolId(symbolId);
    }

    private void backfillIfNeeded(Long symbolId) {
        LocalDate yesterday = LocalDate.now(KST).minusDays(1);

        Instant lastTs = candleRepository.findTopBySymbolIdAndTimeframeOrderByTsDesc(symbolId, CandleTimeframe.D)
                .map(Candle::getTs)
                .orElse(null);

        LocalDate lastDay = lastTs != null
                ? lastTs.atZone(KST).toLocalDate()
                : LocalDate.now(KST).minusYears(2);

        if (!lastDay.isBefore(yesterday)) {
            log.debug("[MarketDataService] backfill skipped (lastDay={})", lastDay);
            return;
        }

        LocalDate fromDate = lastDay.plusDays(1);
        log.info("[MarketDataService] backfill start: symbolId={} | {} ~ {}", symbolId, fromDate, yesterday);
        marketDataFetchService.fetchMissing(symbolId, fromDate);
    }

    private CandleTimeframe mapTimeframe(String timeframe) {
        if (timeframe == null) {
            return CandleTimeframe.D;
        }
        if ("1m".equals(timeframe)) {
            return CandleTimeframe.MIN;
        }
        return switch (timeframe.toUpperCase()) {
            case "1W", "W" -> CandleTimeframe.W;
            case "1M", "M" -> CandleTimeframe.M;
            case "1MIN", "MIN" -> CandleTimeframe.MIN;
            default -> CandleTimeframe.D;
        };
    }
}
