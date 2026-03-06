package com.atm.domain.symbol.service;

import com.atm.domain.symbol.dto.SymbolSearchResponse;
import com.atm.domain.symbol.exception.SymbolErrorCode;
import com.atm.domain.symbol.repository.SymbolRepositoryCustom;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SymbolSearchService {

    private static final Set<String> VALID_MARKETS = Set.of(
            "KOSPI", "KOSDAQ", "NYSE", "NASDAQ", "AMEX", "INDEX", "ETF");

    private final SymbolRepositoryCustom symbolRepositoryCustom;

    public Page<SymbolSearchResponse> searchSymbols(String keyword, String market, Pageable pageable) {
        if (keyword == null || keyword.isBlank()) {
            throw new BusinessException(SymbolErrorCode.INVALID_SEARCH_QUERY);
        }

        if (market != null && !market.isBlank() && !VALID_MARKETS.contains(market.toUpperCase())) {
            throw new BusinessException(SymbolErrorCode.INVALID_MARKET_TYPE);
        }

        return symbolRepositoryCustom.searchSymbols(keyword, market, pageable)
                .map(SymbolSearchResponse::from);
    }
}
