package com.atm.domain.marketdata.scheduler;

import com.atm.domain.marketdata.service.MarketDataFetchService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MarketDataSchedulerTest {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    @Mock
    private MarketDataFetchService marketDataFetchService;

    @InjectMocks
    private MarketDataScheduler marketDataScheduler;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(marketDataScheduler, "startSymbolId", 1L);
        ReflectionTestUtils.setField(marketDataScheduler, "dailyAggregateTradingDays", 5);
        ReflectionTestUtils.setField(marketDataScheduler, "minuteTradingDays", 2);
    }

    @Test
    void skipsWhenPreviousTradingDayAlreadyCollected() {
        when(marketDataFetchService.isDailyAndMinuteCollectedForDate(eq(1L), org.mockito.ArgumentMatchers.any(LocalDate.class)))
                .thenReturn(true);

        marketDataScheduler.schedulePreviousTradingDayRefresh();

        LocalDate expectedTradingDay = resolveExpectedPreviousTradingDay(LocalDate.now(KST));
        verify(marketDataFetchService).isDailyAndMinuteCollectedForDate(1L, expectedTradingDay);
        verify(marketDataFetchService, never()).fetchDailyAllAndAggregateRecentTradingDays(
                org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.any(LocalDate.class),
                org.mockito.ArgumentMatchers.anyInt());
        verify(marketDataFetchService, never()).fetchMinuteAllRecentTradingDays(
                org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.any(LocalDate.class),
                org.mockito.ArgumentMatchers.anyInt());
    }

    @Test
    void fetchesDailyThenMinuteWhenNotCollected() {
        when(marketDataFetchService.isDailyAndMinuteCollectedForDate(eq(1L), org.mockito.ArgumentMatchers.any(LocalDate.class)))
                .thenReturn(false);

        marketDataScheduler.schedulePreviousTradingDayRefresh();

        ArgumentCaptor<LocalDate> dateCaptor = ArgumentCaptor.forClass(LocalDate.class);
        InOrder inOrder = inOrder(marketDataFetchService);
        inOrder.verify(marketDataFetchService).isDailyAndMinuteCollectedForDate(eq(1L), dateCaptor.capture());
        inOrder.verify(marketDataFetchService).fetchDailyAllAndAggregateRecentTradingDays(1L, dateCaptor.getValue(), 5);
        inOrder.verify(marketDataFetchService).fetchMinuteAllRecentTradingDays(1L, dateCaptor.getValue(), 2);

        LocalDate expectedTradingDay = resolveExpectedPreviousTradingDay(LocalDate.now(KST));
        assertEquals(expectedTradingDay, dateCaptor.getValue());
    }

    @Test
    void resolvesPreviousTradingDayToFridayForSunday() {
        LocalDate sunday = LocalDate.of(2026, 3, 15);

        LocalDate resolved = ReflectionTestUtils.invokeMethod(
                marketDataScheduler,
                "resolvePreviousTradingDay",
                sunday);

        assertEquals(LocalDate.of(2026, 3, 13), resolved);
    }

    private LocalDate resolveExpectedPreviousTradingDay(LocalDate baseDate) {
        LocalDate cursor = baseDate.minusDays(1);
        while (cursor.getDayOfWeek() == DayOfWeek.SATURDAY || cursor.getDayOfWeek() == DayOfWeek.SUNDAY) {
            cursor = cursor.minusDays(1);
        }
        return cursor;
    }
}
