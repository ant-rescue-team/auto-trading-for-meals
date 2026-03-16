package com.atm.domain.strategy.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "strategy_rules")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_draft_id", nullable = false)
    private StrategyDraft strategyDraft;

    @Column(nullable = false, length = 20)
    private String section;

    @Column(name = "rule_order", nullable = false)
    private int ruleOrder;

    @Column(name = "template_code", length = 80)
    private String templateCode;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String expression;

    @Column(nullable = false)
    private boolean enabled;

    @OneToMany(mappedBy = "rule", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("paramOrder ASC, id ASC")
    private List<StrategyRuleParam> params = new ArrayList<>();

    public StrategyRule(
            StrategyDraft strategyDraft,
            String section,
            int ruleOrder,
            String templateCode,
            String expression,
            boolean enabled
    ) {
        this.strategyDraft = strategyDraft;
        this.section = section;
        this.ruleOrder = ruleOrder;
        this.templateCode = templateCode;
        this.expression = expression;
        this.enabled = enabled;
    }

    public void addParam(StrategyRuleParam param) {
        this.params.add(param);
    }
}
