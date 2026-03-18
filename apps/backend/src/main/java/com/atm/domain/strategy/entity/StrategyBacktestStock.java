package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_backtest_stocks", indexes = {
        @Index(name = "idx_strategy_backtest_stocks_backtest_id", columnList = "backtest_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_backtest_stocks_backtest_symbol", columnNames = {"backtest_id", "symbol_id"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyBacktestStock {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "backtest_id", nullable = false)
    private StrategyBacktest backtest;

    @Column(name = "symbol_id")
    private Long symbolId;

    @Column(nullable = false, length = 12)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    public StrategyBacktestStock(StrategyBacktest backtest, Long symbolId, String code, String name) {
        this.backtest = backtest;
        this.symbolId = symbolId;
        this.code = code;
        this.name = name;
    }
}
