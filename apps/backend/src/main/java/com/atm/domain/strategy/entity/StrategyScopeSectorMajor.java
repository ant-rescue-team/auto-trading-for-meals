package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_scope_sector_majors", uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_scope_sector_majors_strategy_major", columnNames = {"strategy_draft_id", "sector_major"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyScopeSectorMajor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_draft_id", nullable = false)
    private StrategyDraft strategyDraft;

    @Column(name = "sector_major", nullable = false, columnDefinition = "TEXT")
    private String sectorMajor;

    public StrategyScopeSectorMajor(StrategyDraft strategyDraft, String sectorMajor) {
        this.strategyDraft = strategyDraft;
        this.sectorMajor = sectorMajor;
    }
}
