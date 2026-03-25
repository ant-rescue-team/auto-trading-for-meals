package com.atm.domain.leaderboard.repository;

import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Optional;

public interface LeaderboardSnapshotRepository extends JpaRepository<LeaderboardSnapshot, Long> {

    @Query("""
            select s
            from LeaderboardSnapshot s
            where s.calculatedAt = :calculatedAt
              and s.periodType = :periodType
              and s.tradingMode = :tradingMode
              and (
                    (:tradingMode = 'PAPER' and s.user.leaderboardPublicPaper = true)
                 or (:tradingMode = 'LIVE' and s.user.leaderboardPublicLive = true)
              )
            order by s.returnRate desc
            """)
    Page<LeaderboardSnapshot> findVisibleByCalculatedAtAndPeriodTypeAndTradingModeOrderByReturnRateDesc(
            @Param("calculatedAt") LocalDate calculatedAt,
            @Param("periodType") PeriodType periodType,
            @Param("tradingMode") String tradingMode,
            Pageable pageable
    );

    @Query("""
            select s
            from LeaderboardSnapshot s
            where s.calculatedAt = :calculatedAt
              and s.periodType = :periodType
              and s.tradingMode = :tradingMode
              and (
                    (:tradingMode = 'PAPER' and s.user.leaderboardPublicPaper = true)
                 or (:tradingMode = 'LIVE' and s.user.leaderboardPublicLive = true)
              )
            order by s.mdd asc
            """)
    Page<LeaderboardSnapshot> findVisibleByCalculatedAtAndPeriodTypeAndTradingModeOrderByMddAsc(
            @Param("calculatedAt") LocalDate calculatedAt,
            @Param("periodType") PeriodType periodType,
            @Param("tradingMode") String tradingMode,
            Pageable pageable
    );

    @Query("""
            select s
            from LeaderboardSnapshot s
            where s.calculatedAt = :calculatedAt
              and s.periodType = :periodType
              and s.tradingMode = :tradingMode
              and (
                    (:tradingMode = 'PAPER' and s.user.leaderboardPublicPaper = true)
                 or (:tradingMode = 'LIVE' and s.user.leaderboardPublicLive = true)
              )
            order by s.winRate desc
            """)
    Page<LeaderboardSnapshot> findVisibleByCalculatedAtAndPeriodTypeAndTradingModeOrderByWinRateDesc(
            @Param("calculatedAt") LocalDate calculatedAt,
            @Param("periodType") PeriodType periodType,
            @Param("tradingMode") String tradingMode,
            Pageable pageable
    );

    // 이전 기준일 순위 조회 (tradingMode 포함)
    Optional<LeaderboardSnapshot> findByCalculatedAtAndPeriodTypeAndTradingModeAndUserId(
            LocalDate calculatedAt, PeriodType periodType, String tradingMode, Long userId);

    void deleteByCalculatedAtAndPeriodTypeAndTradingMode(
            LocalDate calculatedAt,
            PeriodType periodType,
            String tradingMode
    );

    // 가장 최근의 스냅샷 기준일을 조회
    Optional<LeaderboardSnapshot> findTopByOrderByCalculatedAtDesc();
}
