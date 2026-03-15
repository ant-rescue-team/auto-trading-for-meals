package com.atm.domain.symbol.service;

import com.atm.integration.krx.client.KrxOpenApiUniverseClient;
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
    private final KrxOpenApiUniverseClient krxOpenApiUniverseClient;

    @Value("${app.market-data.universe-sync.enabled:true}")
    private boolean enabled;

    @Transactional
    public void syncUniverseFlags(LocalDate baseDate) {
        if (!enabled) {
            log.info("[SymbolUniverseSync] skipped. sync is disabled.");
            return;
        }

        if (!krxOpenApiUniverseClient.isEnabled()) {
            log.info("[SymbolUniverseSync] skipped. KRX open api sync is disabled.");
            return;
        }

        List<String> kospi200Codes = krxOpenApiUniverseClient.fetchKospi200Codes(baseDate);
        List<String> krx300Codes = krxOpenApiUniverseClient.fetchKrx300Codes(baseDate);

        if (kospi200Codes.isEmpty() && krx300Codes.isEmpty()) {
            log.warn("[SymbolUniverseSync] skipped. no codes fetched for KOSPI200/KRX300.");
            return;
        }

        if (!kospi200Codes.isEmpty()) {
            symbolRepository.clearKospi200Flags();
            int updated = symbolRepository.markKospi200ByCodes(kospi200Codes);
            log.info("[SymbolUniverseSync] KOSPI200 synced. requested={} updated={}", kospi200Codes.size(), updated);
        } else {
            log.warn("[SymbolUniverseSync] KOSPI200 sync skipped. empty code set -> keep previous flags.");
        }

        if (!krx300Codes.isEmpty()) {
            symbolRepository.clearKrx300Flags();
            int updated = symbolRepository.markKrx300ByCodes(krx300Codes);
            log.info("[SymbolUniverseSync] KRX300 synced. requested={} updated={}", krx300Codes.size(), updated);
        } else {
            log.warn("[SymbolUniverseSync] KRX300 sync skipped. empty code set -> keep previous flags.");
        }
    }
}
