package com.atm.domain.leaderboard.repository;

import com.atm.domain.leaderboard.entity.LeaderboardDailyStatsSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface LeaderboardDailyStatsSnapshotRepository extends JpaRepository<LeaderboardDailyStatsSnapshot, Long> {

    Optional<LeaderboardDailyStatsSnapshot> findByAsOfDateAndTradingMode(LocalDate asOfDate, String tradingMode);

    Optional<LeaderboardDailyStatsSnapshot> findTopByTradingModeOrderByAsOfDateDesc(String tradingMode);
}

