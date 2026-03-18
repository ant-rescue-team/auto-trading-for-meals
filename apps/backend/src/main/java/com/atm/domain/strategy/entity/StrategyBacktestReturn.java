package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Entity
@Table(name = "strategy_backtest_returns", indexes = {
        @Index(name = "idx_strategy_backtest_returns_backtest_date", columnList = "backtest_id, trade_date")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_backtest_returns_backtest_date", columnNames = {"backtest_id", "trade_date"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyBacktestReturn {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "backtest_id", nullable = false)
    private StrategyBacktest backtest;

    @Column(name = "trade_date", nullable = false)
    private LocalDate tradeDate;

    @Column(nullable = false)
    private Long asset;

    @Column(nullable = false)
    private Double rt;

    @Column(name = "period_rt", nullable = false)
    private Double periodRt;

    @Column(name = "kospi")
    private Double kospi;

    @Column(name = "kosdaq")
    private Double kosdaq;

    public StrategyBacktestReturn(
            StrategyBacktest backtest,
            LocalDate tradeDate,
            Long asset,
            Double rt,
            Double periodRt,
            Double kospi,
            Double kosdaq
    ) {
        this.backtest = backtest;
        this.tradeDate = tradeDate;
        this.asset = asset;
        this.rt = rt;
        this.periodRt = periodRt;
        this.kospi = kospi;
        this.kosdaq = kosdaq;
    }
}
