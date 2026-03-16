package com.atm.domain.symbol.service;

import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.integration.naver.client.NaverUniverseClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SymbolUniverseSyncServiceTest {

    @Mock
    private SymbolRepository symbolRepository;
    @Mock
    private NaverUniverseClient naverUniverseClient;

    @InjectMocks
    private SymbolUniverseSyncService symbolUniverseSyncService;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(symbolUniverseSyncService, "enabled", true);
    }

    @Test
    void syncsKospi200WhenNaverReturnsCodes() {
        LocalDate baseDate = LocalDate.of(2026, 3, 13);

        when(naverUniverseClient.isEnabled()).thenReturn(true);
        when(naverUniverseClient.fetchKospi200Codes(baseDate)).thenReturn(List.of("005930", "000660"));

        symbolUniverseSyncService.syncUniverseFlags(baseDate);

        verify(symbolRepository).clearKospi200Flags();
        verify(symbolRepository).markKospi200ByCodes(List.of("005930", "000660"));
    }

    @Test
    void skipsWhenNaverIsDisabled() {
        LocalDate baseDate = LocalDate.of(2026, 3, 13);

        when(naverUniverseClient.isEnabled()).thenReturn(false);

        symbolUniverseSyncService.syncUniverseFlags(baseDate);

        verify(naverUniverseClient, never()).fetchKospi200Codes(any());
        verifyNoInteractions(symbolRepository);
    }

    @Test
    void keepsFlagsWhenNothingFetched() {
        LocalDate baseDate = LocalDate.of(2026, 3, 13);

        when(naverUniverseClient.isEnabled()).thenReturn(true);
        when(naverUniverseClient.fetchKospi200Codes(baseDate)).thenReturn(List.of());

        symbolUniverseSyncService.syncUniverseFlags(baseDate);

        verify(symbolRepository, never()).clearKospi200Flags();
        verify(symbolRepository, never()).markKospi200ByCodes(any());
    }

    @Test
    void skipsWhenGlobalSyncIsDisabled() {
        LocalDate baseDate = LocalDate.of(2026, 3, 13);
        ReflectionTestUtils.setField(symbolUniverseSyncService, "enabled", false);

        symbolUniverseSyncService.syncUniverseFlags(baseDate);

        verify(symbolRepository, never()).clearKospi200Flags();
        verify(symbolRepository, never()).markKospi200ByCodes(any());
        verify(naverUniverseClient, never()).fetchKospi200Codes(any());
    }
}
