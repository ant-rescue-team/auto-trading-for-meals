package com.atm.domain.leaderboard.repository;

import com.atm.domain.leaderboard.entity.LeaderboardCashFlowSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface LeaderboardCashFlowSnapshotRepository extends JpaRepository<LeaderboardCashFlowSnapshot, Long> {

    Optional<LeaderboardCashFlowSnapshot> findTopByUserIdAndTradingModeAndAsOfDateLessThanOrderByAsOfDateDesc(
            Long userId,
            String tradingMode,
            LocalDate asOfDate
    );
}
