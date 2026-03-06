package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SymbolRepositoryCustom {

    Page<Symbol> searchSymbols(String keyword, Market market, Pageable pageable);
}
