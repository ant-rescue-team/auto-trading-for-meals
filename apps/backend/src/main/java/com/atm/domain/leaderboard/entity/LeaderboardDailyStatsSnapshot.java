package com.atm.domain.leaderboard.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(
        name = "leaderboard_daily_stats_snapshots",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_leaderboard_daily_stats",
                        columnNames = {"as_of_date", "trading_mode"}
                )
        }
)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LeaderboardDailyStatsSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "as_of_date", nullable = false)
    private LocalDate asOfDate;

    @Column(name = "trading_mode", nullable = false, length = 10)
    private String tradingMode;

    @Column(name = "participants_count", nullable = false)
    private Integer participantsCount;

    @Column(name = "disclosed_count", nullable = false)
    private Integer disclosedCount;

    @Column(name = "disclosure_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal disclosureRate;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @Builder
    public LeaderboardDailyStatsSnapshot(LocalDate asOfDate,
                                         String tradingMode,
                                         Integer participantsCount,
                                         Integer disclosedCount,
                                         BigDecimal disclosureRate) {
        this.asOfDate = asOfDate;
        this.tradingMode = tradingMode;
        this.participantsCount = participantsCount;
        this.disclosedCount = disclosedCount;
        this.disclosureRate = disclosureRate;
    }

    public void updateStats(Integer participantsCount, Integer disclosedCount, BigDecimal disclosureRate) {
        this.participantsCount = participantsCount;
        this.disclosedCount = disclosedCount;
        this.disclosureRate = disclosureRate;
    }
}

