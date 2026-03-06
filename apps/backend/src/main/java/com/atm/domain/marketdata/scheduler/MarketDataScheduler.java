package com.atm.domain.marketdata.scheduler;

import com.atm.domain.marketdata.service.MarketDataFetchService;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class MarketDataScheduler {

    private final MarketDataFetchService marketDataFetchService;

    @Scheduled(cron = "0 0 16 * * *", zone = "Asia/Seoul")
    public void scheduleDailyCandleRefresh() {
        marketDataFetchService.fetchRecentDailyAllAndAggregate(1L);
    }
}
