package com.atm.domain.trading.repository;

import com.atm.domain.trading.entity.LiveTradingPosition;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LiveTradingPositionRepository extends JpaRepository<LiveTradingPosition, Long> {

    Optional<LiveTradingPosition> findFirstBySessionIdAndSymbolCodeAndStatus(
            Long sessionId,
            String symbolCode,
            String status
    );

    List<LiveTradingPosition> findBySessionIdAndStatusOrderByUpdatedAtDesc(
            Long sessionId,
            String status
    );

    List<LiveTradingPosition> findByUserIdAndStrategyIdAndTradingModeAndStatusOrderByUpdatedAtDesc(
            Long userId,
            Long strategyId,
            String tradingMode,
            String status
    );
}
