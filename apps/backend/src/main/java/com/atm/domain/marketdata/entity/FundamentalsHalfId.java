package com.atm.domain.marketdata.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.io.Serializable;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class FundamentalsHalfId implements Serializable {

    @Column(name = "symbol_id")
    private Long symbolId;

    @Column(name = "fiscal_year")
    private Integer fiscalYear;

    @Column(name = "fiscal_half")
    private Short fiscalHalf;

    @Column(name = "is_estimate")
    private Boolean isEstimate;
}
