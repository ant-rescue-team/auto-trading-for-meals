package com.atm.domain.marketdata.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "symbol_quote_last")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SymbolQuoteLast {

    @Id
    @Column(name = "symbol_id")
    private Long symbolId;

    @Column(name = "shares_outstanding")
    private Long sharesOutstanding;

    @Column(name = "as_of_ts", nullable = false)
    private Instant asOfTs;

    // 현재 시세
    @Column(name = "last", nullable = false, precision = 18, scale = 4)
    private BigDecimal last;

    @Column(name = "prev_close", precision = 18, scale = 4)
    private BigDecimal prevClose;

    @Column(name = "market_cap", precision = 24, scale = 4)
    private BigDecimal marketCap;

    @Column(name = "per", precision = 12, scale = 4)
    private BigDecimal per;

    @Column(name = "pbr", precision = 12, scale = 4)
    private BigDecimal pbr;

    @Column(name = "eps", precision = 18, scale = 4)
    private BigDecimal eps;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
