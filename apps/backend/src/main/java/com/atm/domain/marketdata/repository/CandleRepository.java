package com.atm.domain.marketdata.repository;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleId;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface CandleRepository extends JpaRepository<Candle, CandleId> {
    List<Candle> findBySymbolIdAndTimeframeOrderByTsDesc(Long symbolId, CandleTimeframe timeframe);

    List<Candle> findBySymbolIdAndTimeframeAndTsBetweenOrderByTsDesc(Long symbolId, CandleTimeframe timeframe,
            Instant from,
            Instant to);

    List<Candle> findBySymbolIdAndTimeframeAndTsBetweenOrderByTsAsc(Long symbolId, CandleTimeframe timeframe,
            Instant from,
            Instant to);

    Optional<Candle> findTopBySymbolIdAndTimeframeOrderByTsDesc(Long symbolId, CandleTimeframe timeframe);

    boolean existsByTimeframeAndTsGreaterThanEqualAndTsLessThan(
            CandleTimeframe timeframe,
            Instant fromInclusive,
            Instant toExclusive);

    long countDistinctSymbolIdByTimeframeAndTsGreaterThanEqualAndTsLessThan(
            CandleTimeframe timeframe,
            Instant fromInclusive,
            Instant toExclusive);
}
