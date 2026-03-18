package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_backtest_event_positions", indexes = {
        @Index(name = "idx_strategy_backtest_event_positions_event_id", columnList = "event_id, code")
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyBacktestEventPosition {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "event_id", nullable = false)
    private StrategyBacktestEvent event;

    @Column(name = "symbol_id", nullable = false)
    private Long symbolId;

    @Column(nullable = false, length = 12)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false)
    private Long quantity;

    @Column(name = "avg_buy_price", nullable = false)
    private Double avgBuyPrice;

    @Column(name = "close_price", nullable = false)
    private Double closePrice;

    @Column(name = "market_value", nullable = false)
    private Long marketValue;

    @Column(nullable = false)
    private Double weight;

    public StrategyBacktestEventPosition(
            StrategyBacktestEvent event,
            Long symbolId,
            String code,
            String name,
            Long quantity,
            Double avgBuyPrice,
            Double closePrice,
            Long marketValue,
            Double weight
    ) {
        this.event = event;
        this.symbolId = symbolId;
        this.code = code;
        this.name = name;
        this.quantity = quantity;
        this.avgBuyPrice = avgBuyPrice;
        this.closePrice = closePrice;
        this.marketValue = marketValue;
        this.weight = weight;
    }
}
