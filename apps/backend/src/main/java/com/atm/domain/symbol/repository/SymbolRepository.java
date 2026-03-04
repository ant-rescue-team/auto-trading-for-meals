package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.Symbol;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SymbolRepository extends JpaRepository<Symbol, Long> {
}
