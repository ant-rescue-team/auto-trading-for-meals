package com.atm.domain.marketdata.repository;

import com.atm.domain.marketdata.entity.FundamentalsHalf;
import com.atm.domain.marketdata.entity.FundamentalsHalfId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FundamentalsHalfRepository extends JpaRepository<FundamentalsHalf, FundamentalsHalfId> {

    @Query("SELECT f FROM FundamentalsHalf f " +
            "WHERE f.id.symbolId = :symbolId " +
            "AND f.id.fiscalYear BETWEEN :startYear AND :endYear " +
            "AND f.id.isEstimate = false " +
            "ORDER BY f.id.fiscalYear ASC, f.id.fiscalHalf ASC")
    List<FundamentalsHalf> findBySymbolIdAndYearRange(
            @Param("symbolId") Long symbolId,
            @Param("startYear") int startYear,
            @Param("endYear") int endYear);
}
