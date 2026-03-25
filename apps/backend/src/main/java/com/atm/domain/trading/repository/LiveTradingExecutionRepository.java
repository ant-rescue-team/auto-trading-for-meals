package com.atm.domain.trading.repository;

import com.atm.domain.trading.entity.LiveTradingExecution;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.OffsetDateTime;
import java.util.List;

public interface LiveTradingExecutionRepository extends JpaRepository<LiveTradingExecution, Long> {

    /** 세션의 최근 체결 내역 (대시보드 최근거래 표시용) */
    List<LiveTradingExecution> findBySessionIdOrderByExecutedAtDesc(Long sessionId, Pageable pageable);

    /** 유저 + 전략의 최근 체결 내역 */
    List<LiveTradingExecution> findByUserIdAndStrategyIdOrderByExecutedAtDesc(
            Long userId, Long strategyId, Pageable pageable);

    List<LiveTradingExecution> findByUserIdOrderByExecutedAtDesc(Long userId, Pageable pageable);

    List<LiveTradingExecution> findByUserIdAndTradingModeOrderByExecutedAtDesc(
            Long userId,
            String tradingMode,
            Pageable pageable
    );

    List<LiveTradingExecution> findByUserIdAndTradingMode(Long userId, String tradingMode);

    List<LiveTradingExecution> findByUserIdAndTradingModeAndExecutedAtBetween(
            Long userId,
            String tradingMode,
            OffsetDateTime start,
            OffsetDateTime end
    );

    List<LiveTradingExecution> findByUserIdAndOrderNoIn(Long userId, List<String> orderNos);
}
