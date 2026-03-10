package com.atm.domain.marketdata.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.LocalDate;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class FundamentalSnapshotDailyId implements Serializable {

    @Column(name = "symbol_id")
    private Long symbolId;

    @Column(name = "trade_date")
    private LocalDate tradeDate;
}
