package com.atm.domain.marketdata.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "fundamentals_annual")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FundamentalsAnnual {

    @EmbeddedId
    private FundamentalsAnnualId id;

    // Per-Share
    @Column(precision = 18, scale = 4)
    private BigDecimal eps;

    @Column(precision = 18, scale = 4)
    private BigDecimal bps;

    @Column(precision = 18, scale = 4)
    private BigDecimal cps;

    @Column(precision = 18, scale = 4)
    private BigDecimal sps;

    // EBITDA 산출용
    @Column(name = "operating_income", precision = 24, scale = 4)
    private BigDecimal operatingIncome;

    @Column(name = "depreciation_amortization", precision = 24, scale = 4)
    private BigDecimal depreciationAmortization;

    @Column(name = "net_debt", precision = 24, scale = 4)
    private BigDecimal netDebt;

    // Dividend
    @Column(precision = 18, scale = 4)
    private BigDecimal dps;

    @Column(name = "dividend_yield_pct", precision = 6, scale = 3)
    private BigDecimal dividendYieldPct;

    @Column(name = "payout_ratio_pct", precision = 6, scale = 3)
    private BigDecimal payoutRatioPct;

    @Column(length = 40)
    private String source;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
