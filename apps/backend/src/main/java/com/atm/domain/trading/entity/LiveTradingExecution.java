package com.atm.domain.trading.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.OffsetDateTime;

/**
 * 자동매매 체결 내역
 * KIS API 체결 발생 시 이 테이블에 기록하여 실행 로그 및 성과 계산에 활용한다.
 */
@Entity
@Table(name = "live_trading_executions")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LiveTradingExecution {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "strategy_id", nullable = false)
    private Long strategyId;

    @Column(name = "trading_mode", nullable = false, length = 10)
    private String tradingMode;

    @Column(name = "symbol_code", nullable = false, length = 12)
    private String symbolCode;

    @Column(name = "symbol_name", nullable = false, length = 120)
    private String symbolName;

    @Column(nullable = false, length = 4)
    private String side;  // BUY | SELL

    @Column(nullable = false)
    private Long quantity;

    @Column(nullable = false)
    private Long price;

    @Column(nullable = false)
    private Long amount;

    @Column(name = "pnl_rate")
    private Double pnlRate;

    @Column(name = "order_no", length = 40)
    private String orderNo;

    @Column(name = "executed_at", nullable = false)
    private OffsetDateTime executedAt;

    @Column(name = "created_at", nullable = false, updatable = false,
            columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime createdAt;

    // ── Factory ──────────────────────────────────────────────

    @Builder
    public LiveTradingExecution(Long sessionId, Long userId, Long strategyId,
                                 String tradingMode, String symbolCode, String symbolName,
                                 String side, Long quantity, Long price, Double pnlRate,
                                 String orderNo) {
        this.sessionId   = sessionId;
        this.userId      = userId;
        this.strategyId  = strategyId;
        this.tradingMode = tradingMode;
        this.symbolCode  = symbolCode;
        this.symbolName  = symbolName;
        this.side        = side;
        this.quantity    = quantity;
        this.price       = price;
        this.amount      = price * quantity;
        this.pnlRate     = pnlRate;
        this.orderNo     = orderNo;
        this.executedAt  = OffsetDateTime.now();
        this.createdAt   = OffsetDateTime.now();
    }
}