package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.repository.CandleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MarketDataBatchSaver {

    private final CandleRepository candleRepository;

    @Transactional
    public void saveAll(List<Candle> candles) {
        candleRepository.saveAll(candles);
    }
}
