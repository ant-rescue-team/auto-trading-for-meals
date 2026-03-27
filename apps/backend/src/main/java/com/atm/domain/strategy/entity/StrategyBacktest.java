package com.atm.domain.strategy.entity;

import com.atm.domain.user.entity.User;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Locale;

@Entity
@Table(name = "strategy_backtests", indexes = {
        @Index(name = "idx_strategy_backtests_public_id", columnList = "public_id", unique = true),
        @Index(name = "idx_strategy_backtests_strategy_id", columnList = "strategy_id"),
        @Index(name = "idx_strategy_backtests_user_request_hash", columnList = "user_id, request_hash")
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyBacktest extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "public_id", nullable = false, length = 120, unique = true)
    private String publicId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_id", nullable = false)
    private StrategyDraft strategyDraft;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(nullable = false)
    private Long capital;

    @Column(name = "fee_rate", nullable = false)
    private Double feeRate;

    @Column(name = "slippage_rate", nullable = false)
    private Double slippageRate;

    @Column(name = "rebalance_cycle", nullable = false, length = 20)
    private String rebalanceCycle;

    @Column(name = "max_holdings", nullable = false)
    private Integer maxHoldings;

    @Column(name = "daily_avg_return")
    private Double dailyAvgReturn;

    @Column(name = "total_return")
    private Double totalReturn;

    @Column(name = "cagr")
    private Double cagr;

    @Column(name = "mdd")
    private Double mdd;

    @Column(name = "win_rate")
    private Double winRate;

    @Column(name = "principal")
    private Long principal;

    @Column(name = "profit")
    private Long profit;

    @Column(name = "total_asset")
    private Long totalAsset;

    @Column(name = "requested_at", nullable = false)
    private OffsetDateTime requestedAt;

    @Column(name = "finished_at")
    private OffsetDateTime finishedAt;

    @Column(name = "request_hash", length = 64)
    private String requestHash;

    @Column(name = "strategy_snapshot_json", columnDefinition = "TEXT")
    private String strategySnapshotJson;

    @Builder
    public StrategyBacktest(
            String publicId,
            StrategyDraft strategyDraft,
            User user,
            String status,
            LocalDate startDate,
            LocalDate endDate,
            Long capital,
            Double feeRate,
            Double slippageRate,
            String rebalanceCycle,
            Integer maxHoldings,
            Long principal,
            OffsetDateTime requestedAt,
            String requestHash,
            String strategySnapshotJson
    ) {
        this.publicId = publicId;
        this.strategyDraft = strategyDraft;
        this.user = user;
        this.status = status;
        this.startDate = startDate;
        this.endDate = endDate;
        this.capital = capital;
        this.feeRate = feeRate;
        this.slippageRate = slippageRate;
        this.rebalanceCycle = rebalanceCycle;
        this.maxHoldings = maxHoldings;
        this.principal = principal;
        this.requestedAt = requestedAt;
        this.requestHash = requestHash;
        this.strategySnapshotJson = strategySnapshotJson;
    }

    public void markPrepared(OffsetDateTime finishedAt) {
        this.status = "PREPARED";
        this.dailyAvgReturn = 0.0;
        this.totalReturn = 0.0;
        this.cagr = 0.0;
        this.mdd = 0.0;
        this.winRate = 0.0;
        this.principal = this.capital;
        this.profit = 0L;
        this.totalAsset = this.capital;
        this.finishedAt = finishedAt;
    }

    public void markRunning() {
        this.status = "RUNNING";
    }

    public void markCompleted(
            Double dailyAvgReturn,
            Double totalReturn,
            Double cagr,
            Double mdd,
            Double winRate,
            Long profit,
            Long totalAsset,
            OffsetDateTime finishedAt
    ) {
        this.status = "COMPLETED";
        this.dailyAvgReturn = dailyAvgReturn;
        this.totalReturn = totalReturn;
        this.cagr = cagr;
        this.mdd = mdd;
        this.winRate = winRate;
        this.principal = this.capital;
        this.profit = profit;
        this.totalAsset = totalAsset;
        this.finishedAt = finishedAt;
    }

    public void markFailed(OffsetDateTime finishedAt) {
        this.status = "FAILED";
        this.dailyAvgReturn = 0.0;
        this.totalReturn = 0.0;
        this.cagr = 0.0;
        this.mdd = 0.0;
        this.winRate = 0.0;
        this.principal = this.capital;
        this.profit = 0L;
        this.totalAsset = this.capital;
        this.finishedAt = finishedAt;
    }

    public void markCanceled(OffsetDateTime finishedAt) {
        this.status = "CANCELED";
        this.dailyAvgReturn = 0.0;
        this.totalReturn = 0.0;
        this.cagr = 0.0;
        this.mdd = 0.0;
        this.winRate = 0.0;
        this.principal = this.capital;
        this.profit = 0L;
        this.totalAsset = this.capital;
        this.finishedAt = finishedAt;
    }

    public boolean isTerminalStatus() {
        String normalized = this.status == null ? "" : this.status.trim().toUpperCase(Locale.ROOT);
        return "COMPLETED".equals(normalized)
                || "FAILED".equals(normalized)
                || "CANCELED".equals(normalized)
                || "CANCELLED".equals(normalized)
                || "PREPARED".equals(normalized);
    }
}
