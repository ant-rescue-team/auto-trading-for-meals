package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_scope_markets", uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_scope_markets_strategy_market", columnNames = {"strategy_draft_id", "market"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyScopeMarket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_draft_id", nullable = false)
    private StrategyDraft strategyDraft;

    @Column(nullable = false, length = 20)
    private String market;

    public StrategyScopeMarket(StrategyDraft strategyDraft, String market) {
        this.strategyDraft = strategyDraft;
        this.market = market;
    }
}
