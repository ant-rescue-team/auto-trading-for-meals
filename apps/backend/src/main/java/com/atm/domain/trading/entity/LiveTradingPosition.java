package com.atm.domain.trading.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * 자동매매 엔진 기준의 포지션 상태 스냅샷.
 * <p>
 * broker holdings 와 별도로 유지하여, 전략 리밸런싱/손절 로직에서
 * 진입 기준가/진입일/현재 보유수량을 안정적으로 추적한다.
 */
@Entity
@Table(name = "live_trading_positions")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LiveTradingPosition {

    public static final String STATUS_OPEN = "OPEN";
    public static final String STATUS_CLOSED = "CLOSED";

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

    @Column(name = "symbol_id")
    private Long symbolId;

    @Column(name = "symbol_code", nullable = false, length = 12)
    private String symbolCode;

    @Column(name = "symbol_name", nullable = false, length = 120)
    private String symbolName;

    @Column(nullable = false)
    private Long quantity;

    @Column(name = "avg_buy_price", nullable = false)
    private Long avgBuyPrice;

    @Column(name = "entry_reference_price")
    private Double entryReferencePrice;

    @Column(name = "entry_date")
    private LocalDate entryDate;

    @Column(name = "last_rebalanced_at")
    private OffsetDateTime lastRebalancedAt;

    @Column(name = "last_synced_at", nullable = false)
    private OffsetDateTime lastSyncedAt;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "closed_at")
    private OffsetDateTime closedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false, columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false, columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime updatedAt;

    public static LiveTradingPosition open(
            Long sessionId,
            Long userId,
            Long strategyId,
            String tradingMode,
            Long symbolId,
            String symbolCode,
            String symbolName,
            long quantity,
            long buyPrice,
            Double entryReferencePrice,
            LocalDate entryDate
    ) {
        if (sessionId == null || userId == null || strategyId == null) {
            throw new IllegalArgumentException("sessionId/userId/strategyId are required");
        }
        if (tradingMode == null || tradingMode.isBlank()) {
            throw new IllegalArgumentException("tradingMode is required");
        }
        if (symbolCode == null || symbolCode.isBlank() || symbolName == null || symbolName.isBlank()) {
            throw new IllegalArgumentException("symbolCode/symbolName are required");
        }
        if (quantity <= 0) {
            throw new IllegalArgumentException("quantity must be positive for open position");
        }
        if (buyPrice <= 0) {
            throw new IllegalArgumentException("buyPrice must be positive for open position");
        }

        LiveTradingPosition position = new LiveTradingPosition();
        position.sessionId = sessionId;
        position.userId = userId;
        position.strategyId = strategyId;
        position.tradingMode = tradingMode != null ? tradingMode.toUpperCase() : null;
        position.symbolId = symbolId;
        position.symbolCode = symbolCode;
        position.symbolName = symbolName;
        position.quantity = quantity;
        position.avgBuyPrice = buyPrice;
        position.entryReferencePrice = entryReferencePrice != null ? entryReferencePrice : (double) buyPrice;
        position.entryDate = entryDate != null ? entryDate : LocalDate.now();
        position.lastSyncedAt = OffsetDateTime.now();
        position.status = STATUS_OPEN;
        position.closedAt = null;
        return position;
    }

    public void applyBuy(long buyQuantity, long buyPrice) {
        if (!isOpen()) {
            throw new IllegalStateException("cannot buy into closed position");
        }
        if (buyQuantity <= 0 || buyPrice <= 0) {
            throw new IllegalArgumentException("buy quantity/price must be positive");
        }

        long currentQty = this.quantity != null ? this.quantity : 0L;
        long currentAvg = this.avgBuyPrice != null ? this.avgBuyPrice : 0L;
        long newQty = currentQty + buyQuantity;

        double weightedCost = (currentAvg * (double) currentQty) + (buyPrice * (double) buyQuantity);
        this.avgBuyPrice = Math.round(weightedCost / newQty);
        this.quantity = newQty;
        this.lastSyncedAt = OffsetDateTime.now();
    }

    public void applySell(long sellQuantity) {
        if (!isOpen()) {
            throw new IllegalStateException("cannot sell from closed position");
        }
        if (sellQuantity <= 0) {
            throw new IllegalArgumentException("sell quantity must be positive");
        }
        if (sellQuantity > this.quantity) {
            throw new IllegalArgumentException("sell quantity exceeds holding quantity");
        }

        this.quantity = this.quantity - sellQuantity;
        this.lastSyncedAt = OffsetDateTime.now();

        if (this.quantity == 0L) {
            this.status = STATUS_CLOSED;
            this.closedAt = OffsetDateTime.now();
        }
    }

    public void markRebalanced(OffsetDateTime at) {
        this.lastRebalancedAt = at != null ? at : OffsetDateTime.now();
    }

    public void markSynced(OffsetDateTime at) {
        this.lastSyncedAt = at != null ? at : OffsetDateTime.now();
    }

    public boolean isOpen() {
        return STATUS_OPEN.equals(this.status);
    }
}
