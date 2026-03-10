package com.atm.domain.marketdata.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "fundamental_snapshots_daily")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FundamentalSnapshotDaily {

    @EmbeddedId
    private FundamentalSnapshotDailyId id;

    @Column(name = "eps_ttm", precision = 18, scale = 4)
    private BigDecimal epsTtm;

    @Column(name = "bps", precision = 18, scale = 4)
    private BigDecimal bps;

    @Column(name = "per_ttm", precision = 12, scale = 4)
    private BigDecimal perTtm;

    @Column(name = "pbr", precision = 12, scale = 4)
    private BigDecimal pbr;

    @Column(name = "psr_ttm", precision = 12, scale = 4)
    private BigDecimal psrTtm;

    @Column(name = "pcr_ttm", precision = 12, scale = 4)
    private BigDecimal pcrTtm;

    @Column(name = "ev_ebitda_ttm", precision = 12, scale = 4)
    private BigDecimal evEbitdaTtm;

    @Column(name = "market_cap", precision = 24, scale = 4)
    private BigDecimal marketCap;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
