package com.atm.domain.marketdata.repository;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleId;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface CandleRepository extends JpaRepository<Candle, CandleId> {
    List<Candle> findBySymbolIdInAndTimeframeAndTsBetweenOrderBySymbolIdAscTsAsc(
            List<Long> symbolIds,
            CandleTimeframe timeframe,
            Instant from,
            Instant to);

    List<Candle> findBySymbolIdAndTimeframeOrderByTsDesc(Long symbolId, CandleTimeframe timeframe);

    List<Candle> findBySymbolIdAndTimeframeAndTsBetweenOrderByTsDesc(Long symbolId, CandleTimeframe timeframe,
            Instant from,
            Instant to);

    List<Candle> findBySymbolIdAndTimeframeAndTsBetweenOrderByTsAsc(Long symbolId, CandleTimeframe timeframe,
            Instant from,
            Instant to);

    @Query("select distinct c.ts from Candle c where c.timeframe = :timeframe and c.ts >= :from and c.ts < :to order by c.ts asc")
    List<Instant> findDistinctTsByTimeframeAndTsBetweenOrderByTsAsc(
            @Param("timeframe") CandleTimeframe timeframe,
            @Param("from") Instant from,
            @Param("to") Instant to);

    Optional<Candle> findTopBySymbolIdAndTimeframeOrderByTsDesc(Long symbolId, CandleTimeframe timeframe);

    boolean existsByTimeframeAndTsGreaterThanEqualAndTsLessThan(
            CandleTimeframe timeframe,
            Instant fromInclusive,
            Instant toExclusive);

    boolean existsBySymbolIdAndTimeframeAndTsGreaterThanEqualAndTsLessThan(
            Long symbolId,
            CandleTimeframe timeframe,
            Instant fromInclusive,
            Instant toExclusive);

    long countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
            CandleTimeframe timeframe,
            Instant fromInclusive,
            Instant toExclusive);
}
