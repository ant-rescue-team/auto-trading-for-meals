package com.atm.domain.strategy.entity;

import com.atm.domain.user.entity.User;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "strategy_drafts", uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_drafts_user_client_id", columnNames = {"user_id", "client_id"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyDraft extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "client_id", nullable = false, length = 120)
    private String clientId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "target_mode", nullable = false, length = 20)
    private String targetMode;

    @Column(name = "backtest_state", nullable = false, length = 20)
    private String backtestState;

    @Column(name = "ui_mode", nullable = false, length = 20)
    private String uiMode;

    @Column(name = "is_completed", nullable = false)
    private boolean isCompleted;

    @Column(name = "has_completed_once", nullable = false)
    private boolean hasCompletedOnce;

    @Column(name = "editing_section", length = 30)
    private String editingSection;

    @Column(name = "saved_strategy_id", length = 120)
    private String savedStrategyId;

    @Column(name = "primary_buy_priority_code", length = 120)
    private String primaryBuyPriorityCode;

    @Column(name = "primary_buy_priority_direction", length = 10)
    private String primaryBuyPriorityDirection;

    @Column(name = "secondary_buy_priority_code", length = 120)
    private String secondaryBuyPriorityCode;

    @Column(name = "secondary_buy_priority_direction", length = 10)
    private String secondaryBuyPriorityDirection;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    @OneToMany(mappedBy = "strategyDraft", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<StrategyScopeMarket> scopeMarkets = new ArrayList<>();

    @OneToMany(mappedBy = "strategyDraft", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<StrategyScopeSymbol> scopeSymbols = new ArrayList<>();

    @OneToMany(mappedBy = "strategyDraft", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<StrategyScopeSectorMajor> scopeSectorMajors = new ArrayList<>();

    @OneToMany(mappedBy = "strategyDraft", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<StrategyScopeSectorMinor> scopeSectorMinors = new ArrayList<>();

    @OneToMany(mappedBy = "strategyDraft", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<StrategyRule> rules = new ArrayList<>();

    @Builder
    public StrategyDraft(User user, String clientId) {
        this.user = user;
        this.clientId = clientId;
    }

    public void updateCore(
            String name,
            String description,
            String status,
            String targetMode,
            String backtestState,
            String uiMode,
            boolean isCompleted,
            boolean hasCompletedOnce,
            String editingSection,
            String savedStrategyId,
            String primaryBuyPriorityCode,
            String primaryBuyPriorityDirection,
            String secondaryBuyPriorityCode,
            String secondaryBuyPriorityDirection,
            int displayOrder
    ) {
        this.name = name;
        this.description = description;
        this.status = status;
        this.targetMode = targetMode;
        this.backtestState = backtestState;
        this.uiMode = uiMode;
        this.isCompleted = isCompleted;
        this.hasCompletedOnce = hasCompletedOnce;
        this.editingSection = editingSection;
        this.savedStrategyId = savedStrategyId;
        this.primaryBuyPriorityCode = primaryBuyPriorityCode;
        this.primaryBuyPriorityDirection = primaryBuyPriorityDirection;
        this.secondaryBuyPriorityCode = secondaryBuyPriorityCode;
        this.secondaryBuyPriorityDirection = secondaryBuyPriorityDirection;
        this.displayOrder = displayOrder;
    }

    public void replaceScope(
            List<StrategyScopeMarket> markets,
            List<StrategyScopeSymbol> symbols,
            List<StrategyScopeSectorMajor> sectorMajors,
            List<StrategyScopeSectorMinor> sectorMinors
    ) {
        this.scopeMarkets.clear();
        this.scopeSymbols.clear();
        this.scopeSectorMajors.clear();
        this.scopeSectorMinors.clear();
        this.scopeMarkets.addAll(markets);
        this.scopeSymbols.addAll(symbols);
        this.scopeSectorMajors.addAll(sectorMajors);
        this.scopeSectorMinors.addAll(sectorMinors);
    }

    public void replaceRules(List<StrategyRule> rules) {
        this.rules.clear();
        this.rules.addAll(rules);
    }
}
