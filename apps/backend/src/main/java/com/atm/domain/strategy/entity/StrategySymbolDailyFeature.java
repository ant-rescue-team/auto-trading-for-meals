package com.atm.domain.strategy.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Entity
@Table(
        name = "strategy_symbol_daily_features",
        indexes = {
                @Index(name = "idx_strategy_symbol_daily_features_trade_date_window", columnList = "trade_date, window_days"),
                @Index(name = "idx_strategy_symbol_daily_features_symbol_trade_date", columnList = "symbol_id, trade_date")
        }
)
@IdClass(StrategySymbolDailyFeatureId.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategySymbolDailyFeature {

    @Id
    @Column(name = "symbol_id", nullable = false)
    private Long symbolId;

    @Id
    @Column(name = "trade_date", nullable = false)
    private LocalDate tradeDate;

    @Id
    @Column(name = "window_days", nullable = false)
    private Integer windowDays;

    @Column(name = "close_price")
    private Double closePrice;

    @Column(name = "listed_days")
    private Integer listedDays;

    @Column(name = "median_trade_value_non_null")
    private Double medianTradeValueNonNull;

    @Column(name = "median_trade_value_positive")
    private Double medianTradeValuePositive;

    @Column(name = "recent_min_trade_value_positive")
    private Double recentMinTradeValuePositive;

    public StrategySymbolDailyFeature(
            Long symbolId,
            LocalDate tradeDate,
            Integer windowDays,
            Double closePrice,
            Integer listedDays,
            Double medianTradeValueNonNull,
            Double medianTradeValuePositive,
            Double recentMinTradeValuePositive
    ) {
        this.symbolId = symbolId;
        this.tradeDate = tradeDate;
        this.windowDays = windowDays;
        this.closePrice = closePrice;
        this.listedDays = listedDays;
        this.medianTradeValueNonNull = medianTradeValueNonNull;
        this.medianTradeValuePositive = medianTradeValuePositive;
        this.recentMinTradeValuePositive = recentMinTradeValuePositive;
    }
}
