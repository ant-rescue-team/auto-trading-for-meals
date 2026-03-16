package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_scope_sector_minors", uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_scope_sector_minors_strategy_minor", columnNames = {"strategy_draft_id", "sector_major", "sector_minor"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyScopeSectorMinor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_draft_id", nullable = false)
    private StrategyDraft strategyDraft;

    @Column(name = "sector_major", nullable = false, columnDefinition = "TEXT")
    private String sectorMajor;

    @Column(name = "sector_minor", nullable = false, columnDefinition = "TEXT")
    private String sectorMinor;

    public StrategyScopeSectorMinor(StrategyDraft strategyDraft, String sectorMajor, String sectorMinor) {
        this.strategyDraft = strategyDraft;
        this.sectorMajor = sectorMajor;
        this.sectorMinor = sectorMinor;
    }
}
