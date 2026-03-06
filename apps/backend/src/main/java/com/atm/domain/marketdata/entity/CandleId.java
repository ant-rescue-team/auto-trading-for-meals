package com.atm.domain.marketdata.entity;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

public class CandleId implements Serializable {
    private Long symbolId;
    private CandleTimeframe timeframe;
    private Instant ts;

    public CandleId() {
    }

    public CandleId(Long symbolId, CandleTimeframe timeframe, Instant ts) {
        this.symbolId = symbolId;
        this.timeframe = timeframe;
        this.ts = ts;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o)
            return true;
        if (o == null || getClass() != o.getClass())
            return false;
        CandleId candleId = (CandleId) o;
        return Objects.equals(symbolId, candleId.symbolId) &&
                Objects.equals(timeframe, candleId.timeframe) &&
                Objects.equals(ts, candleId.ts);
    }

    @Override
    public int hashCode() {
        return Objects.hash(symbolId, timeframe, ts);
    }
}
