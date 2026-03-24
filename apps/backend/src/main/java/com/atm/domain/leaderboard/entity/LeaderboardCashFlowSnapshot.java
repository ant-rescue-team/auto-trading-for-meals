package com.atm.domain.leaderboard.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(
        name = "leaderboard_cash_flow_snapshots",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_leaderboard_cash_flow_snapshots",
                        columnNames = {"user_id", "trading_mode", "as_of_date"}
                )
        }
)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LeaderboardCashFlowSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "trading_mode", nullable = false, length = 10)
    private String tradingMode;

    @Column(name = "as_of_date", nullable = false)
    private LocalDate asOfDate;

    @Column(name = "actual_cash", nullable = false, precision = 24, scale = 4)
    private BigDecimal actualCash;

    @Column(name = "expected_cash", nullable = false, precision = 24, scale = 4)
    private BigDecimal expectedCash;

    @Column(name = "detected_external_flow", nullable = false, precision = 24, scale = 4)
    private BigDecimal detectedExternalFlow;

    @Column(name = "flow_type", length = 20)
    private String flowType;

    @Column(name = "total_buy_amount", nullable = false, precision = 24, scale = 4)
    private BigDecimal totalBuyAmount;

    @Column(name = "total_sell_amount", nullable = false, precision = 24, scale = 4)
    private BigDecimal totalSellAmount;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Builder
    public LeaderboardCashFlowSnapshot(Long userId,
                                       String tradingMode,
                                       LocalDate asOfDate,
                                       BigDecimal actualCash,
                                       BigDecimal expectedCash,
                                       BigDecimal detectedExternalFlow,
                                       String flowType,
                                       BigDecimal totalBuyAmount,
                                       BigDecimal totalSellAmount) {
        this.userId = userId;
        this.tradingMode = tradingMode;
        this.asOfDate = asOfDate;
        this.actualCash = actualCash;
        this.expectedCash = expectedCash;
        this.detectedExternalFlow = detectedExternalFlow;
        this.flowType = flowType;
        this.totalBuyAmount = totalBuyAmount;
        this.totalSellAmount = totalSellAmount;
    }
}
