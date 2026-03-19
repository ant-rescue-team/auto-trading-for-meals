package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Entity
@Table(name = "strategy_backtest_events", indexes = {
        @Index(name = "idx_strategy_backtest_events_backtest_date", columnList = "backtest_id, event_date, id")
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyBacktestEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "backtest_id", nullable = false)
    private StrategyBacktest backtest;

    @Column(name = "event_date", nullable = false)
    private LocalDate eventDate;

    @Column(name = "event_type", nullable = false, length = 40)
    private String eventType;

    @Column(name = "trigger_code", length = 12)
    private String triggerCode;

    @Column(name = "trigger_name", length = 120)
    private String triggerName;

    @Column(nullable = false)
    private Long cash;

    @Column(name = "total_asset", nullable = false)
    private Long totalAsset;

    public StrategyBacktestEvent(
            StrategyBacktest backtest,
            LocalDate eventDate,
            String eventType,
            String triggerCode,
            String triggerName,
            Long cash,
            Long totalAsset
    ) {
        this.backtest = backtest;
        this.eventDate = eventDate;
        this.eventType = eventType;
        this.triggerCode = triggerCode;
        this.triggerName = triggerName;
        this.cash = cash;
        this.totalAsset = totalAsset;
    }
}
