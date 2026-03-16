package com.atm.domain.symbol.service;

import com.atm.integration.naver.client.NaverUniverseClient;
import com.atm.domain.symbol.repository.SymbolRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class SymbolUniverseSyncService {

    private final SymbolRepository symbolRepository;
    private final NaverUniverseClient naverUniverseClient;

    @Value("${app.market-data.universe-sync.enabled:true}")
    private boolean enabled;

    @Transactional
    public void syncUniverseFlags(LocalDate baseDate) {
        if (!enabled) {
            log.info("[SymbolUniverseSync] skipped. sync is disabled.");
            return;
        }

        boolean naverEnabled = naverUniverseClient.isEnabled();

        if (!naverEnabled) {
            log.info("[SymbolUniverseSync] skipped. NAVER universe sync is disabled.");
            return;
        }

        String kospi200Source = "NAVER";
        List<String> kospi200Codes = naverUniverseClient.fetchKospi200Codes(baseDate);

        if (kospi200Codes.isEmpty()) {
            log.warn("[SymbolUniverseSync] skipped. no codes fetched for KOSPI200.");
            return;
        }

        symbolRepository.clearKospi200Flags();
        int updated = symbolRepository.markKospi200ByCodes(kospi200Codes);
        log.info("[SymbolUniverseSync] KOSPI200 synced. source={} requested={} updated={}",
                kospi200Source, kospi200Codes.size(), updated);
    }
}
