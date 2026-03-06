package com.atm.domain.marketdata.dto.request;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import lombok.Builder;
import lombok.Getter;

import java.time.Instant;

@Getter
@Builder
public class MarketDataSaveRequest {
    private Long symbolId;
    private CandleTimeframe timeframe;
    private Instant ts;
    private Double open;
    private Double high;
    private Double low;
    private Double close;
    private Double adjClose;
    private Double volume;
    private Double tradeValue;

    public Candle toEntity() {
        return Candle.builder()
                .symbolId(symbolId)
                .timeframe(timeframe)
                .ts(ts)
                .open(open)
                .high(high)
                .low(low)
                .close(close)
                .adjClose(adjClose != null ? adjClose : close)
                .volume(volume)
                .tradeValue(tradeValue)
                .build();
    }
}
