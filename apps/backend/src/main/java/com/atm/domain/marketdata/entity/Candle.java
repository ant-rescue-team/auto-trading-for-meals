package com.atm.domain.marketdata.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "candles")
@IdClass(CandleId.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class Candle {
    @Id
    private Long symbolId;
    @Id
    @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.VARCHAR)
    @Column(name = "timeframe", columnDefinition = "VARCHAR(4)")
    @Convert(converter = CandleTimeframeConverter.class)
    private CandleTimeframe timeframe;
    @Id
    private Instant ts;

    private Double open;
    private Double high;
    private Double low;
    private Double close;
    @Column(name = "adj_close")
    private Double adjClose;
    private Double volume;
    private Double tradeValue;

    @PrePersist
    public void prePersist() {
        if (this.adjClose == null) {
            this.adjClose = this.close;
        }
    }
}
