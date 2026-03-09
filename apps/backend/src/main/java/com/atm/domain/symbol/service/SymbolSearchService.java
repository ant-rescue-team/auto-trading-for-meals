
package com.atm.domain.symbol.service;

import com.atm.domain.symbol.dto.SymbolSearchResponse;
import com.atm.domain.symbol.enums.Market;
import com.atm.domain.symbol.exception.SymbolErrorCode;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.domain.symbol.repository.SymbolRepositoryCustom;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SymbolSearchService {

    private final SymbolRepositoryCustom symbolRepositoryCustom;
    private final SymbolRepository symbolRepository;

    public Page<SymbolSearchResponse> searchSymbols(String keyword, String marketStr, Pageable pageable) {
        if (keyword == null || keyword.isBlank()) {
            throw new BusinessException(SymbolErrorCode.INVALID_SEARCH_QUERY);
        }

        Market market = null;
        if (marketStr != null && !marketStr.isBlank()) {
            try {
                market = Market.valueOf(marketStr.toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new BusinessException(SymbolErrorCode.INVALID_MARKET_TYPE);
            }
        }

        return symbolRepositoryCustom.searchSymbols(keyword, market, pageable)
                .map(SymbolSearchResponse::from);
    }

    public SymbolSearchResponse getSymbolById(Long symbolId) {
        return symbolRepository.findById(symbolId)
                .map(SymbolSearchResponse::from)
                .orElseThrow(() -> new BusinessException(SymbolErrorCode.SYMBOL_NOT_FOUND));
    }
}
