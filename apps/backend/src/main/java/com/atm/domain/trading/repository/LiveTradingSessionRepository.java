package com.atm.domain.trading.repository;

import com.atm.domain.trading.entity.LiveTradingSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LiveTradingSessionRepository extends JpaRepository<LiveTradingSession, Long> {

    /** 유저의 특정 전략에 현재 활성(RUNNING|PAUSED) 세션이 있는지 조회 */
    Optional<LiveTradingSession> findFirstByUserIdAndStrategyIdAndStatusIn(
            Long userId, Long strategyId, List<String> statuses);

    /** 유저의 모든 활성 세션 조회 (대시보드 상태 복원용) */
    List<LiveTradingSession> findByUserIdAndStatusIn(Long userId, List<String> statuses);
}