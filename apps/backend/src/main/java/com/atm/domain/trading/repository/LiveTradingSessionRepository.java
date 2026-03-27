package com.atm.domain.trading.repository;

import com.atm.domain.trading.entity.LiveTradingSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LiveTradingSessionRepository extends JpaRepository<LiveTradingSession, Long> {

    /** 유저의 현재 활성(RUNNING|PAUSED) 세션 조회 */
    Optional<LiveTradingSession> findFirstByUserIdAndStatusIn(Long userId, List<String> statuses);

    /** 유저의 모드별 활성(RUNNING|PAUSED) 세션 조회 */
    Optional<LiveTradingSession> findFirstByUserIdAndTradingModeAndStatusIn(
            Long userId,
            String tradingMode,
            List<String> statuses
    );

    Optional<LiveTradingSession> findFirstByUserIdAndTradingModeOrderByUpdatedAtDesc(
            Long userId,
            String tradingMode
    );

    /** 유저의 모든 활성 세션 조회 (대시보드 상태 복원용) */
    List<LiveTradingSession> findByUserIdAndStatusIn(Long userId, List<String> statuses);

    List<LiveTradingSession> findByStatusIn(List<String> statuses);

    boolean existsByUserIdAndStrategyId(Long userId, Long strategyId);
}
