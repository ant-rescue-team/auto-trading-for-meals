package com.atm.domain.marketdata.repository;

import com.atm.domain.marketdata.entity.FundamentalsAnnual;
import com.atm.domain.marketdata.entity.FundamentalsAnnualId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FundamentalsAnnualRepository extends JpaRepository<FundamentalsAnnual, FundamentalsAnnualId> {

    @Query("SELECT f FROM FundamentalsAnnual f " +
            "WHERE f.id.symbolId = :symbolId " +
            "AND f.id.fiscalYear BETWEEN :startYear AND :endYear " +
            "AND f.id.isEstimate = false " +
            "ORDER BY f.id.fiscalYear ASC")
    List<FundamentalsAnnual> findBySymbolIdAndYearRange(
            @Param("symbolId") Long symbolId,
            @Param("startYear") int startYear,
            @Param("endYear") int endYear);

    Optional<FundamentalsAnnual> findTopByIdSymbolIdAndIdIsEstimateFalseOrderByIdFiscalYearDesc(Long symbolId);

    List<FundamentalsAnnual> findByIdSymbolIdAndIdIsEstimateFalseOrderByIdFiscalYearAsc(Long symbolId);
}
