package com.atm.domain.trading.entity;

import com.atm.domain.trading.exception.TradingErrorCode;
import com.atm.global.exception.BusinessException;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.OffsetDateTime;

/**
 * 자동매매 세션 (시작 → 일시정지 ↔ 재개 → 중단)
 * 한 세션 = 한 번의 자동매매 실행 주기 (시작 ~ 중단)
 */
@Entity
@Table(name = "live_trading_sessions")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LiveTradingSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "strategy_id", nullable = false)
    private Long strategyId;

    @Column(name = "trading_mode", nullable = false, length = 10)
    private String tradingMode;  // PAPER | LIVE

    @Column(nullable = false, length = 20)
    private String status;  // RUNNING | PAUSED | STOPPED

    @Column(name = "stop_type", length = 20)
    private String stopType;  // MARKET | KEEP (중단 시)

    @Column(name = "started_at", nullable = false)
    private OffsetDateTime startedAt;

    @Column(name = "stopped_at")
    private OffsetDateTime stoppedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false,
            columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false, columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime updatedAt;

    // ── Factory ──────────────────────────────────────────────

    public static LiveTradingSession start(Long userId, Long strategyId, String tradingMode) {
        LiveTradingSession s = new LiveTradingSession();
        s.userId      = userId;
        s.strategyId  = strategyId;
        s.tradingMode = tradingMode.toUpperCase();
        s.status      = "RUNNING";
        s.startedAt   = OffsetDateTime.now();
        return s;
    }

    // ── State transitions ─────────────────────────────────────

    /** RUNNING → PAUSED */
    public void pause() {
        if (!"RUNNING".equals(status)) {
            throw new BusinessException(TradingErrorCode.INVALID_SESSION_STATUS,
                    "일시정지는 RUNNING 상태에서만 가능합니다. (현재: " + status + ")");
        }
        this.status = "PAUSED";
    }

    /** PAUSED → RUNNING */
    public void resume() {
        if (!"PAUSED".equals(status)) {
            throw new BusinessException(TradingErrorCode.INVALID_SESSION_STATUS,
                    "재개는 PAUSED 상태에서만 가능합니다. (현재: " + status + ")");
        }
        this.status = "RUNNING";
    }

    /** RUNNING | PAUSED → STOPPED */
    public void stop(String stopType) {
        if (!"RUNNING".equals(status) && !"PAUSED".equals(status)) {
            throw new BusinessException(TradingErrorCode.INVALID_SESSION_STATUS,
                    "중단은 RUNNING 또는 PAUSED 상태에서만 가능합니다. (현재: " + status + ")");
        }
        this.status    = "STOPPED";
        this.stopType  = stopType.toUpperCase();
        this.stoppedAt = OffsetDateTime.now();
    }

    /** 활성 세션의 전략 교체 */
    public void switchStrategy(Long strategyId) {
        if (strategyId == null) {
            throw new IllegalArgumentException("strategyId is required");
        }
        this.strategyId = strategyId;
    }

    /** 활성 세션의 모드 교체 (PAPER | LIVE) */
    public void switchTradingMode(String tradingMode) {
        if (tradingMode == null || tradingMode.isBlank()) {
            throw new IllegalArgumentException("tradingMode is required");
        }
        this.tradingMode = tradingMode.toUpperCase();
    }

    // ── Helpers ───────────────────────────────────────────────

    public boolean isActive() {
        return "RUNNING".equals(status) || "PAUSED".equals(status);
    }

    public boolean isRunning() {
        return "RUNNING".equals(status);
    }
}
