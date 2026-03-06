package com.atm.domain.marketdata.port;

import com.atm.domain.marketdata.entity.Candle;

import java.time.LocalDate;
import java.util.List;

public interface MarketDataProvider {
    List<Candle> fetchDailyCandles(Long symbolId, String symbolCode, LocalDate fromDate, LocalDate toDate);
}
