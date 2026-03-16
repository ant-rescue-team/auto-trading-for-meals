package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.Symbol;
import jakarta.transaction.Transactional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SymbolRepository extends JpaRepository<Symbol, Long> {
    Optional<Symbol> findByCode(String code);

    @Query("select s from Symbol s where s.id >= :startId and s.isActive = true order by s.id asc")
    List<Symbol> findActiveSymbolsByStartId(@Param("startId") Long startId);

    @Modifying
    @Transactional
    @Query("update Symbol s set s.isKospi200 = false")
    int clearKospi200Flags();

    @Modifying
    @Transactional
    @Query("update Symbol s set s.isKospi200 = true where s.code in :codes")
    int markKospi200ByCodes(@Param("codes") List<String> codes);

    @Modifying
    @Transactional
    @Query("update Symbol s set s.isAdministrativeIssue = :isAdministrativeIssue, s.isTradingHalted = :isTradingHalted where s.id = :symbolId")
    int updateStatusFlags(
            @Param("symbolId") Long symbolId,
            @Param("isAdministrativeIssue") boolean isAdministrativeIssue,
            @Param("isTradingHalted") boolean isTradingHalted);
}
