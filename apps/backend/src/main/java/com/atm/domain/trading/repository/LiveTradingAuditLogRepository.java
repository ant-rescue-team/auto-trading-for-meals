package com.atm.domain.trading.repository;

import com.atm.domain.trading.entity.LiveTradingAuditLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LiveTradingAuditLogRepository extends JpaRepository<LiveTradingAuditLog, Long> {

    List<LiveTradingAuditLog> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    List<LiveTradingAuditLog> findByUserIdAndTradingModeOrderByCreatedAtDesc(
            Long userId,
            String tradingMode,
            Pageable pageable
    );
}
