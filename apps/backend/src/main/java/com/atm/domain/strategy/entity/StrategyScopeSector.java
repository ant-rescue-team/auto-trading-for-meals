package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_scope_sectors", uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_scope_sectors_strategy_sector", columnNames = {"strategy_draft_id", "sector_major", "sector"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyScopeSector {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_draft_id", nullable = false)
    private StrategyDraft strategyDraft;

    @Column(name = "sector_major", nullable = false, columnDefinition = "TEXT")
    private String sectorMajor;

    @Column(name = "sector", nullable = false, columnDefinition = "TEXT")
    private String sector;

    public StrategyScopeSector(StrategyDraft strategyDraft, String sectorMajor, String sector) {
        this.strategyDraft = strategyDraft;
        this.sectorMajor = sectorMajor;
        this.sector = sector;
    }
}
