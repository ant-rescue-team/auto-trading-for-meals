package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.entity.CandleTimeframe;
import com.atm.domain.marketdata.repository.CandleRepository;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.integration.kis.client.KisDailyPriceClient;
import com.atm.integration.kis.client.KisMinutePriceClient;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MarketDataFetchServiceTest {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    @Mock
    private KisDailyPriceClient kisDailyPriceClient;
    @Mock
    private KisMinutePriceClient kisMinutePriceClient;
    @Mock
    private MarketDataBatchSaver marketDataBatchSaver;
    @Mock
    private CandleRepository candleRepository;
    @Mock
    private SymbolRepository symbolRepository;

    @InjectMocks
    private MarketDataFetchService marketDataFetchService;

    @Test
    void returnsTrueWhenNoActiveSymbols() {
        when(symbolRepository.findActiveSymbolsByStartId(1L)).thenReturn(List.of());

        boolean result = marketDataFetchService.isDailyAndMinuteCollectedForDate(1L, LocalDate.of(2026, 3, 13));

        assertTrue(result);
    }

    @Test
    void returnsTrueWhenDailyAndMinuteCoverAllActiveSymbols() {
        when(symbolRepository.findActiveSymbolsByStartId(1L))
                .thenReturn(List.of(org.mockito.Mockito.mock(Symbol.class), org.mockito.Mockito.mock(Symbol.class)));
        when(candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                eq(CandleTimeframe.D), any(Instant.class), any(Instant.class)))
                .thenReturn(2L);
        when(candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                eq(CandleTimeframe.MIN), any(Instant.class), any(Instant.class)))
                .thenReturn(2L);

        LocalDate tradingDate = LocalDate.of(2026, 3, 13);
        boolean result = marketDataFetchService.isDailyAndMinuteCollectedForDate(1L, tradingDate);

        assertTrue(result);
        Instant fromInclusive = tradingDate.atStartOfDay(KST).toInstant();
        Instant toExclusive = tradingDate.plusDays(1).atStartOfDay(KST).toInstant();
        verify(candleRepository).countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                CandleTimeframe.D, fromInclusive, toExclusive);
        verify(candleRepository).countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                CandleTimeframe.MIN, fromInclusive, toExclusive);
    }

    @Test
    void returnsFalseWhenDailyIsInsufficient() {
        when(symbolRepository.findActiveSymbolsByStartId(1L))
                .thenReturn(List.of(
                        org.mockito.Mockito.mock(Symbol.class),
                        org.mockito.Mockito.mock(Symbol.class),
                        org.mockito.Mockito.mock(Symbol.class)));
        when(candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                eq(CandleTimeframe.D), any(Instant.class), any(Instant.class)))
                .thenReturn(2L);
        when(candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                eq(CandleTimeframe.MIN), any(Instant.class), any(Instant.class)))
                .thenReturn(3L);

        boolean result = marketDataFetchService.isDailyAndMinuteCollectedForDate(1L, LocalDate.of(2026, 3, 13));

        assertFalse(result);
    }

    @Test
    void returnsFalseWhenMinuteIsInsufficient() {
        when(symbolRepository.findActiveSymbolsByStartId(1L))
                .thenReturn(List.of(
                        org.mockito.Mockito.mock(Symbol.class),
                        org.mockito.Mockito.mock(Symbol.class)));
        when(candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                eq(CandleTimeframe.D), any(Instant.class), any(Instant.class)))
                .thenReturn(2L);
        when(candleRepository.countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
                eq(CandleTimeframe.MIN), any(Instant.class), any(Instant.class)))
                .thenReturn(1L);

        boolean result = marketDataFetchService.isDailyAndMinuteCollectedForDate(1L, LocalDate.of(2026, 3, 13));

        assertFalse(result);
    }
}
