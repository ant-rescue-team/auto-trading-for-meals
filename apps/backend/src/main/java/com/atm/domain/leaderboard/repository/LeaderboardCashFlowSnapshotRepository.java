package com.atm.domain.leaderboard.repository;

import com.atm.domain.leaderboard.entity.LeaderboardCashFlowSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

public interface LeaderboardCashFlowSnapshotRepository extends JpaRepository<LeaderboardCashFlowSnapshot, Long> {

    Optional<LeaderboardCashFlowSnapshot> findTopByUserIdAndTradingModeAndAsOfDateLessThanOrderByAsOfDateDesc(
            Long userId,
            String tradingMode,
            LocalDate asOfDate
    );

    @Query("""
            select coalesce(sum(s.detectedExternalFlow), 0)
            from LeaderboardCashFlowSnapshot s
            where s.userId = :userId
              and s.tradingMode = :tradingMode
              and s.asOfDate > :fromExclusive
              and s.asOfDate <= :toInclusive
            """)
    BigDecimal sumDetectedExternalFlowBetween(
            @Param("userId") Long userId,
            @Param("tradingMode") String tradingMode,
            @Param("fromExclusive") LocalDate fromExclusive,
            @Param("toInclusive") LocalDate toInclusive
    );
}
