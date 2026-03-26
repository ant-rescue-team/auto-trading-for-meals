package com.atm.domain.strategy.entity;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.Objects;

public class StrategySymbolDailyFeatureId implements Serializable {
    private Long symbolId;
    private LocalDate tradeDate;
    private Integer windowDays;

    public StrategySymbolDailyFeatureId() {
    }

    public StrategySymbolDailyFeatureId(Long symbolId, LocalDate tradeDate, Integer windowDays) {
        this.symbolId = symbolId;
        this.tradeDate = tradeDate;
        this.windowDays = windowDays;
    }

    @Override
    public boolean equals(Object object) {
        if (this == object) {
            return true;
        }
        if (object == null || getClass() != object.getClass()) {
            return false;
        }
        StrategySymbolDailyFeatureId that = (StrategySymbolDailyFeatureId) object;
        return Objects.equals(symbolId, that.symbolId)
                && Objects.equals(tradeDate, that.tradeDate)
                && Objects.equals(windowDays, that.windowDays);
    }

    @Override
    public int hashCode() {
        return Objects.hash(symbolId, tradeDate, windowDays);
    }
}
