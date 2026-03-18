package com.atm.domain.marketdata.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "index_candles")
@IdClass(IndexCandleId.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class IndexCandle {

    @Id
    @Column(name = "index_name", nullable = false, length = 32)
    private String indexName;

    @Column(name = "index_code", nullable = false, length = 8)
    private String indexCode;

    @Id
    private Instant ts;

    private Double open;
    private Double high;
    private Double low;
    private Double close;

    @Column(name = "adj_close")
    private Double adjClose;

    private Double volume;

    @Column(name = "trade_value")
    private Double tradeValue;

    @PrePersist
    public void prePersist() {
        if (this.adjClose == null) {
            this.adjClose = this.close;
        }
    }
}
