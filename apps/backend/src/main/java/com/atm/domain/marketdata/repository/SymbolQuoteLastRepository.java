package com.atm.domain.marketdata.repository;

import com.atm.domain.marketdata.entity.SymbolQuoteLast;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SymbolQuoteLastRepository extends JpaRepository<SymbolQuoteLast, Long> {
}
