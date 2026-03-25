package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.dto.response.SupplyDemandPointDto;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.integration.kis.client.KisInvestorTrendClient;
import com.atm.integration.kis.dto.response.KisInvestorTrendItem;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class MarketSupplyDemandService {

    private static final DateTimeFormatter KIS_DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final SymbolRepository symbolRepository;
    private final KisInvestorTrendClient kisInvestorTrendClient;

    @Transactional(readOnly = true)
    public List<SupplyDemandPointDto> getSupplyDemand(Long symbolId) {
        Symbol symbol = symbolRepository.findById(symbolId)
                .orElseThrow(() -> new IllegalArgumentException("Symbol not found: " + symbolId));

        String stockCode = normalizeStockCode(symbol.getCode());
        List<KisInvestorTrendItem> items = kisInvestorTrendClient.getInvestorTrends(stockCode);
        if (items == null || items.isEmpty()) {
            return List.of();
        }

        List<SupplyDemandPointDto> mapped = new ArrayList<>();
        for (KisInvestorTrendItem item : items) {
            if (item == null || item.getStckBsopDate() == null || item.getStckBsopDate().isBlank()) {
                continue;
            }

            mapped.add(SupplyDemandPointDto.builder()
                    .tradeDate(normalizeDate(item.getStckBsopDate()))
                    .foreignNetQty(parseLong(item.getFrgnNtbyQty()))
                    .institutionNetQty(parseLong(item.getOrgnNtbyQty()))
                    .individualNetQty(parseLong(item.getPrsnNtbyQty()))
                    .foreignNetAmountEok(toEokFromMillionWon(item.getFrgnNtbyTrPbmn()))
                    .institutionNetAmountEok(toEokFromMillionWon(item.getOrgnNtbyTrPbmn()))
                    .individualNetAmountEok(toEokFromMillionWon(item.getPrsnNtbyTrPbmn()))
                    .build());
        }

        mapped.sort(Comparator.comparing(SupplyDemandPointDto::getTradeDate));

        if (mapped.size() > 20) {
            return new ArrayList<>(mapped.subList(mapped.size() - 20, mapped.size()));
        }
        return mapped;
    }

    private String normalizeStockCode(String code) {
        if (code == null) {
            return "";
        }
        String normalized = code.trim().toUpperCase();
        if (normalized.length() == 7 && normalized.startsWith("A")) {
            return normalized.substring(1);
        }
        return normalized;
    }

    private String normalizeDate(String raw) {
        try {
            return LocalDate.parse(raw, KIS_DATE_FORMATTER).toString();
        } catch (Exception e) {
            return raw;
        }
    }

    private Long parseLong(String raw) {
        if (raw == null || raw.isBlank()) {
            return 0L;
        }

        String normalized = raw.trim().replace(",", "");
        if (normalized.isEmpty() || "-".equals(normalized)) {
            return 0L;
        }

        try {
            return Long.parseLong(normalized);
        } catch (NumberFormatException e) {
            log.debug("[MarketSupplyDemandService] failed to parse long. raw={}", raw);
            return 0L;
        }
    }

    private BigDecimal toEokFromMillionWon(String raw) {
        BigDecimal millionWon = parseBigDecimal(raw);
        if (millionWon == null) {
            return null;
        }
        return millionWon.divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }

    private BigDecimal parseBigDecimal(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }

        String normalized = raw.trim().replace(",", "");
        if (normalized.isEmpty() || "-".equals(normalized)) {
            return null;
        }

        try {
            return new BigDecimal(normalized);
        } catch (NumberFormatException e) {
            log.debug("[MarketSupplyDemandService] failed to parse decimal. raw={}", raw);
            return null;
        }
    }
}
