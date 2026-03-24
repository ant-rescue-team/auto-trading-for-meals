package com.atm.domain.leaderboard.entity;

import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZonedDateTime;

@Entity
@Table(name = "leaderboard_snapshots")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LeaderboardSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "calculated_at", nullable = false)
    private LocalDate calculatedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "period_type", nullable = false, length = 20)
    private PeriodType periodType;

    @Column(name = "trading_mode", nullable = false, length = 20)
    private String tradingMode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    private PortfolioAccount portfolio;

    @Column(name = "current_rank", nullable = false)
    private Integer currentRank;

    @Column(name = "prev_rank", nullable = false)
    private Integer prevRank = 0;

    @Column(name = "return_rate", nullable = false, precision = 9, scale = 4)
    private BigDecimal returnRate = BigDecimal.ZERO;

    @Column(nullable = false, precision = 9, scale = 4)
    private BigDecimal mdd = BigDecimal.ZERO;

    @Column(name = "win_rate", nullable = false, precision = 9, scale = 4)
    private BigDecimal winRate = BigDecimal.ZERO;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private ZonedDateTime createdAt;

    @Builder
    public LeaderboardSnapshot(LocalDate calculatedAt, PeriodType periodType, String tradingMode, User user, PortfolioAccount portfolio, 
                               Integer currentRank, Integer prevRank, BigDecimal returnRate, BigDecimal mdd, BigDecimal winRate) {
        this.calculatedAt = calculatedAt;
        this.periodType = periodType;
        this.tradingMode = tradingMode;
        this.user = user;
        this.portfolio = portfolio;
        this.currentRank = currentRank;
        this.prevRank = prevRank != null ? prevRank : 0;
        this.returnRate = returnRate;
        this.mdd = mdd;
        this.winRate = winRate;
    }
}
