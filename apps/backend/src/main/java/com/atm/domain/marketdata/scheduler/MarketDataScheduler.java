package com.atm.domain.marketdata.scheduler;

import com.atm.domain.marketdata.service.MarketDataFetchService;
import com.atm.domain.marketdata.service.MarketDataFundamentalSyncService;
import com.atm.domain.symbol.service.SymbolUniverseSyncService;
import com.atm.domain.trading.service.LiveTradingOpeningPlanService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;

@Slf4j
@Component
@RequiredArgsConstructor
public class MarketDataScheduler {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final MarketDataFetchService marketDataFetchService;
    private final MarketDataFundamentalSyncService marketDataFundamentalSyncService;
    private final SymbolUniverseSyncService symbolUniverseSyncService;
    private final LiveTradingOpeningPlanService liveTradingOpeningPlanService;
    @Value("${app.market-data.scheduler.start-symbol-id}")
    private long startSymbolId;
    @Value("${app.market-data.scheduler.daily-aggregate-trading-days}")
    private int dailyAggregateTradingDays;
    @Value("${app.market-data.scheduler.minute-trading-days}")
    private int minuteTradingDays;

    @Scheduled(cron = "0 0 6 * * MON-FRI", zone = "Asia/Seoul")
    public void schedulePreviousTradingDayRefresh() {
        LocalDate today = LocalDate.now(KST);
        LocalDate previousTradingDay = resolvePreviousTradingDay(today);

        try {
            symbolUniverseSyncService.syncUniverseFlags(previousTradingDay);
        } catch (Exception e) {
            log.error("[MarketDataScheduler] universe sync failed. continue market-data refresh. message={}", e.getMessage(), e);
        }

        boolean candlesCollected = marketDataFetchService.isDailyAndMinuteCollectedForDate(startSymbolId, previousTradingDay);
        if (candlesCollected) {
            log.info("[MarketDataScheduler] candles already collected for {}. skip candle refresh only.", previousTradingDay);
        } else {
            log.info("[MarketDataScheduler] start candle refresh. previousTradingDay={} (daily/weekly/monthly:{} -> minute:{})",
                    previousTradingDay, dailyAggregateTradingDays, minuteTradingDays);
            marketDataFetchService.fetchDailyAllAndAggregateRecentTradingDays(
                    startSymbolId,
                    previousTradingDay,
                    dailyAggregateTradingDays);
            marketDataFetchService.fetchMinuteAllRecentTradingDays(
                    startSymbolId,
                    previousTradingDay,
                    minuteTradingDays);
        }

        try {
            marketDataFundamentalSyncService.syncForActiveSymbols(startSymbolId, previousTradingDay);
        } catch (Exception e) {
            log.error("[MarketDataScheduler] indicator sync failed. previousTradingDay={} message={}",
                    previousTradingDay, e.getMessage(), e);
        }
        log.info("[MarketDataScheduler] done. previousTradingDay={}", previousTradingDay);
    }

    // 리더보드 장마감 배치 완료 이후 호출한다.
    public void runPostCloseMinuteRefreshAndTomorrowRebalance(LocalDate tradingDay) {
        LocalDate todayTradingDay = tradingDay != null ? tradingDay : LocalDate.now(KST);
        try {
            log.info("[MarketDataScheduler] post-close minute refresh start. tradingDay={} startSymbolId={}",
                    todayTradingDay, startSymbolId);
            marketDataFetchService.fetchMinuteAllByDate(startSymbolId, todayTradingDay);
            log.info("[MarketDataScheduler] post-close minute refresh done. tradingDay={}", todayTradingDay);
        } catch (Exception e) {
            log.error("[MarketDataScheduler] post-close minute refresh failed. tradingDay={} message={}",
                    todayTradingDay, e.getMessage(), e);
            return;
        }

        try {
            int refreshedSessions = liveTradingOpeningPlanService.refreshPlansForTomorrowRebalance(todayTradingDay);
            log.info("[MarketDataScheduler] tomorrow rebalance plan refresh done. tradingDay={} refreshedSessions={}",
                    todayTradingDay, refreshedSessions);
        } catch (Exception e) {
            log.error("[MarketDataScheduler] tomorrow rebalance plan refresh failed. tradingDay={} message={}",
                    todayTradingDay, e.getMessage(), e);
        }
    }

    private LocalDate resolvePreviousTradingDay(LocalDate baseDate) {
        LocalDate cursor = baseDate.minusDays(1);
        while (cursor.getDayOfWeek() == DayOfWeek.SATURDAY || cursor.getDayOfWeek() == DayOfWeek.SUNDAY) {
            cursor = cursor.minusDays(1);
        }
        return cursor;
    }
}
