package com.atm.domain.trading.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.OffsetDateTime;

@Entity
@Table(name = "live_trading_audit_logs")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LiveTradingAuditLog {

    public static final String ACTION_START = "START";
    public static final String ACTION_STOP = "STOP";
    public static final String ACTION_SWITCH_STRATEGY = "SWITCH_STRATEGY";
    public static final String ACTION_SWITCH_TRADING_MODE = "SWITCH_TRADING_MODE";
    public static final String ACTION_PAUSE = "PAUSE";
    public static final String ACTION_RESUME = "RESUME";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "session_id")
    private Long sessionId;

    @Column(name = "strategy_id")
    private Long strategyId;

    @Column(name = "trading_mode", nullable = false, length = 10)
    private String tradingMode;

    @Column(nullable = false, length = 30)
    private String action;

    @Column(name = "detail")
    private String detail;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false, columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime createdAt;

    public static LiveTradingAuditLog create(
            Long userId,
            Long sessionId,
            Long strategyId,
            String tradingMode,
            String action,
            String detail
    ) {
        if (userId == null) {
            throw new IllegalArgumentException("userId is required");
        }
        if (tradingMode == null || tradingMode.isBlank()) {
            throw new IllegalArgumentException("tradingMode is required");
        }
        if (action == null || action.isBlank()) {
            throw new IllegalArgumentException("action is required");
        }

        LiveTradingAuditLog log = new LiveTradingAuditLog();
        log.userId = userId;
        log.sessionId = sessionId;
        log.strategyId = strategyId;
        log.tradingMode = tradingMode.toUpperCase();
        log.action = action.toUpperCase();
        log.detail = detail;
        return log;
    }
}
