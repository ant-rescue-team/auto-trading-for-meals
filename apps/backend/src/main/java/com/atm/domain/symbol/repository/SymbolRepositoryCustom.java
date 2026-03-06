package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.Symbol;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SymbolRepositoryCustom {

    Page<Symbol> searchSymbols(String keyword, String market, Pageable pageable);
}
