package com.atm.domain.leaderboard.repository;

import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface LeaderboardSnapshotRepository extends JpaRepository<LeaderboardSnapshot, Long> {
    
    // tradingMode 필터가 추가된 조회 메서드들
    Page<LeaderboardSnapshot> findByCalculatedAtAndPeriodTypeAndTradingModeOrderByCurrentRankAsc(
            LocalDate calculatedAt, PeriodType periodType, String tradingMode, Pageable pageable);
    
    Page<LeaderboardSnapshot> findByCalculatedAtAndPeriodTypeAndTradingModeOrderByReturnRateDesc(
            LocalDate calculatedAt, PeriodType periodType, String tradingMode, Pageable pageable);
    
    Page<LeaderboardSnapshot> findByCalculatedAtAndPeriodTypeAndTradingModeOrderByMddAsc(
            LocalDate calculatedAt, PeriodType periodType, String tradingMode, Pageable pageable);
    
    Page<LeaderboardSnapshot> findByCalculatedAtAndPeriodTypeAndTradingModeOrderByWinRateDesc(
            LocalDate calculatedAt, PeriodType periodType, String tradingMode, Pageable pageable);

    // 이전 기준일 순위 조회 (tradingMode 포함)
    Optional<LeaderboardSnapshot> findByCalculatedAtAndPeriodTypeAndTradingModeAndUserId(
            LocalDate calculatedAt, PeriodType periodType, String tradingMode, Long userId);

    // 가장 최근의 스냅샷 기준일을 조회
    Optional<LeaderboardSnapshot> findTopByOrderByCalculatedAtDesc();
}
