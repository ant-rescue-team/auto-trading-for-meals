package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_rule_params")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyRuleParam {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_rule_id", nullable = false)
    private StrategyRule rule;

    @Column(name = "param_order", nullable = false)
    private int paramOrder;

    @Column(name = "param_key", nullable = false, length = 80)
    private String key;

    @Column(name = "param_type", nullable = false, length = 20)
    private String type;

    @Column(name = "param_value", nullable = false, columnDefinition = "TEXT")
    private String value;

    @Column(length = 30)
    private String unit;

    public StrategyRuleParam(
            StrategyRule rule,
            int paramOrder,
            String key,
            String type,
            String value,
            String unit
    ) {
        this.rule = rule;
        this.paramOrder = paramOrder;
        this.key = key;
        this.type = type;
        this.value = value;
        this.unit = unit;
    }
}
