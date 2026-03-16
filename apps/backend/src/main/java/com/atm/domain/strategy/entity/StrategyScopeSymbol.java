package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_scope_symbols")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyScopeSymbol {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_draft_id", nullable = false)
    private StrategyDraft strategyDraft;

    @Column(name = "symbol_id")
    private Long symbolId;

    @Column(length = 12)
    private String code;

    @Column(length = 120)
    private String name;

    @Column(length = 20)
    private String market;

    @Column(name = "sector_major", columnDefinition = "TEXT")
    private String sectorMajor;

    @Column(name = "sector_minor", columnDefinition = "TEXT")
    private String sectorMinor;

    public StrategyScopeSymbol(
            StrategyDraft strategyDraft,
            Long symbolId,
            String code,
            String name,
            String market,
            String sectorMajor,
            String sectorMinor
    ) {
        this.strategyDraft = strategyDraft;
        this.symbolId = symbolId;
        this.code = code;
        this.name = name;
        this.market = market;
        this.sectorMajor = sectorMajor;
        this.sectorMinor = sectorMinor;
    }
}
