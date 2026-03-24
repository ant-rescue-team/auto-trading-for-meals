package com.atm.domain.trading.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.OffsetDateTime;

/**
 * 자동매매 주문 실행 큐.
 * <p>
 * 주문 의도(OPENING_BUY/STOP_LOSS/...)를 저장하고,
 * 디스패처가 status/priority/dispatchMode 기준으로 집행 순서를 결정한다.
 */
@Entity
@Table(name = "live_trading_orders")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LiveTradingOrder {

    public static final String MODE_PAPER = "PAPER";
    public static final String MODE_LIVE = "LIVE";

    public static final String SIDE_BUY = "BUY";
    public static final String SIDE_SELL = "SELL";

    public static final String TYPE_OPENING_BUY = "OPENING_BUY";
    public static final String TYPE_REBALANCE_BUY = "REBALANCE_BUY";
    public static final String TYPE_REBALANCE_SELL = "REBALANCE_SELL";
    public static final String TYPE_STOP_LOSS = "STOP_LOSS";
    public static final String TYPE_FORCE_LIQUIDATION = "FORCE_LIQUIDATION";
    public static final String TYPE_MANUAL = "MANUAL";

    public static final String DISPATCH_REALTIME = "REALTIME";
    public static final String DISPATCH_BATCH_OPEN = "BATCH_OPEN";

    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_QUEUED = "QUEUED";
    public static final String STATUS_SENT = "SENT";
    public static final String STATUS_FILLED = "FILLED";
    public static final String STATUS_FAILED = "FAILED";
    public static final String STATUS_CANCELED = "CANCELED";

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

    @Column(nullable = false, length = 4)
    private String side;

    @Column(nullable = false)
    private Long quantity;

    @Column(name = "order_type", nullable = false, length = 30)
    private String orderType;

    @Column(name = "dispatch_mode", nullable = false, length = 20)
    private String dispatchMode;

    @Column(nullable = false)
    private Integer priority;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "scheduled_at")
    private OffsetDateTime scheduledAt;

    @Column(name = "requested_at", nullable = false)
    private OffsetDateTime requestedAt;

    @Column(name = "queued_at")
    private OffsetDateTime queuedAt;

    @Column(name = "sent_at")
    private OffsetDateTime sentAt;

    @Column(name = "filled_at")
    private OffsetDateTime filledAt;

    @Column(name = "failed_at")
    private OffsetDateTime failedAt;

    @Column(name = "broker_order_no", length = 40)
    private String brokerOrderNo;

    @Column(name = "fail_reason")
    private String failReason;

    @Column(name = "retry_count", nullable = false)
    private Integer retryCount;

    @Column(name = "max_retry", nullable = false)
    private Integer maxRetry;

    @Column(name = "next_retry_at")
    private OffsetDateTime nextRetryAt;

    @Column(name = "last_error_code", length = 40)
    private String lastErrorCode;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false, columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false, columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime updatedAt;

    public static LiveTradingOrder create(
            Long sessionId,
            Long userId,
            Long strategyId,
            String tradingMode,
            Long symbolId,
            String symbolCode,
            String symbolName,
            String side,
            long quantity,
            String orderType,
            String dispatchMode,
            int priority,
            OffsetDateTime scheduledAt
    ) {
        if (sessionId == null || userId == null || strategyId == null) {
            throw new IllegalArgumentException("sessionId/userId/strategyId are required");
        }
        if (symbolCode == null || symbolCode.isBlank() || symbolName == null || symbolName.isBlank()) {
            throw new IllegalArgumentException("symbolCode/symbolName are required");
        }
        if (quantity <= 0) {
            throw new IllegalArgumentException("quantity must be positive");
        }

        LiveTradingOrder order = new LiveTradingOrder();
        order.sessionId = sessionId;
        order.userId = userId;
        order.strategyId = strategyId;
        order.tradingMode = tradingMode != null ? tradingMode.toUpperCase() : null;
        order.symbolId = symbolId;
        order.symbolCode = symbolCode;
        order.symbolName = symbolName;
        order.side = side != null ? side.toUpperCase() : null;
        order.quantity = quantity;
        order.orderType = orderType != null ? orderType.toUpperCase() : null;
        order.dispatchMode = dispatchMode != null ? dispatchMode.toUpperCase() : null;
        order.priority = Math.max(0, priority);
        order.status = STATUS_PENDING;
        order.scheduledAt = scheduledAt;
        order.requestedAt = OffsetDateTime.now();
        order.retryCount = 0;
        order.maxRetry = 3;
        return order;
    }

    public void markQueued() {
        this.status = STATUS_QUEUED;
        this.queuedAt = OffsetDateTime.now();
    }

    public void markSent(String brokerOrderNo) {
        this.status = STATUS_SENT;
        this.sentAt = OffsetDateTime.now();
        this.brokerOrderNo = brokerOrderNo;
        this.nextRetryAt = null;
    }

    public void markFilled() {
        this.status = STATUS_FILLED;
        this.filledAt = OffsetDateTime.now();
        this.nextRetryAt = null;
    }

    public void markFailed(String reason) {
        this.nextRetryAt = null;
        this.lastErrorCode = null;
        this.status = STATUS_FAILED;
        this.failedAt = OffsetDateTime.now();
        this.failReason = reason;
    }

    public boolean canRetry() {
        int retry = this.retryCount != null ? this.retryCount : 0;
        int max = this.maxRetry != null ? this.maxRetry : 0;
        return retry <= max;
    }

    public void markDispatchFailedWithRetry(String errorCode, String reason, OffsetDateTime retryAt) {
        this.failedAt = OffsetDateTime.now();
        this.failReason = reason;
        this.lastErrorCode = errorCode;
        this.retryCount = (this.retryCount == null ? 0 : this.retryCount) + 1;

        if (retryAt != null && canRetry()) {
            this.status = STATUS_PENDING;
            this.scheduledAt = retryAt;
            this.nextRetryAt = retryAt;
            return;
        }

        this.status = STATUS_FAILED;
        this.nextRetryAt = null;
    }

    public void markDispatchDeferred(String errorCode, String reason, OffsetDateTime retryAt) {
        OffsetDateTime effectiveRetryAt = retryAt != null ? retryAt : OffsetDateTime.now().plusSeconds(5);
        this.failedAt = OffsetDateTime.now();
        this.failReason = reason;
        this.lastErrorCode = errorCode;
        this.retryCount = (this.retryCount == null ? 0 : this.retryCount) + 1;
        this.status = STATUS_PENDING;
        this.scheduledAt = effectiveRetryAt;
        this.nextRetryAt = effectiveRetryAt;
    }

    public void retryNow() {
        if (!STATUS_FAILED.equals(this.status)) {
            throw new IllegalStateException("only failed orders can be retried");
        }
        if (!canRetry()) {
            throw new IllegalStateException("retry limit exceeded");
        }

        this.status = STATUS_PENDING;
        OffsetDateTime now = OffsetDateTime.now();
        this.scheduledAt = now;
        this.nextRetryAt = now;
        this.failReason = null;
    }

    public void executeNow() {
        if (!STATUS_PENDING.equals(this.status)) {
            throw new IllegalStateException("only pending orders can be executed now");
        }
        if (!TYPE_OPENING_BUY.equals(this.orderType)) {
            throw new IllegalStateException("only opening buy orders can be executed now");
        }
        if (this.scheduledAt == null || !this.scheduledAt.isAfter(OffsetDateTime.now())) {
            throw new IllegalStateException("only future scheduled orders can be executed now");
        }

        OffsetDateTime now = OffsetDateTime.now();
        this.scheduledAt = now;
        this.nextRetryAt = now;
    }

    public void cancel(String reason) {
        this.status = STATUS_CANCELED;
        this.failReason = reason;
    }

    public boolean isRealtime() {
        return DISPATCH_REALTIME.equals(this.dispatchMode);
    }
}
