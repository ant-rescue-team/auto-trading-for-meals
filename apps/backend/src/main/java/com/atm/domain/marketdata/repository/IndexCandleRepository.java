package com.atm.domain.marketdata.repository;

import com.atm.domain.marketdata.entity.IndexCandle;
import com.atm.domain.marketdata.entity.IndexCandleId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface IndexCandleRepository extends JpaRepository<IndexCandle, IndexCandleId> {
    boolean existsByIndexNameAndTsGreaterThanEqualAndTsLessThan(
            String indexName,
            Instant fromInclusive,
            Instant toExclusive);

    List<IndexCandle> findByIndexNameAndTsBetweenOrderByTsAsc(
            String indexName,
            Instant from,
            Instant to);

    Optional<IndexCandle> findTopByIndexNameOrderByTsAsc(String indexName);

    Optional<IndexCandle> findTopByIndexNameOrderByTsDesc(String indexName);
}
