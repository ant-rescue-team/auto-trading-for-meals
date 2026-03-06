package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.Symbol;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SymbolRepository extends JpaRepository<Symbol, Long> {
    Optional<Symbol> findByCode(String code);

    @Query("select s from Symbol s where s.id >= :startId and s.isActive = true order by s.id asc")
    List<Symbol> findActiveSymbolsByStartId(@Param("startId") Long startId);
}
