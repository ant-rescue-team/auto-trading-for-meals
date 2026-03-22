package com.atm.domain.strategy.entity;

import com.atm.domain.user.entity.User;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "strategy_backtest_defaults", uniqueConstraints = {
        @UniqueConstraint(name = "uk_strategy_backtest_defaults_user_id", columnNames = "user_id")
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StrategyBacktestDefaults extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "start_date", nullable = false, length = 20)
    private String startDate;

    @Column(name = "end_date", nullable = false, length = 20)
    private String endDate;

    @Column(name = "backtest_range_mode", nullable = false, length = 20)
    private String backtestRangeMode;

    @Column(nullable = false, length = 20)
    private String fee;

    @Column(nullable = false, length = 20)
    private String slippage;

    @Column(nullable = false, length = 30)
    private String capital;

    @Column(name = "rebalance_cycle", nullable = false, length = 20)
    private String rebalanceCycle;

    @Column(name = "max_holdings", nullable = false, length = 20)
    private String maxHoldings;

    @Builder
    public StrategyBacktestDefaults(
            User user,
            String startDate,
            String endDate,
            String backtestRangeMode,
            String fee,
            String slippage,
            String capital,
            String rebalanceCycle,
            String maxHoldings
    ) {
        this.user = user;
        this.startDate = startDate;
        this.endDate = endDate;
        this.backtestRangeMode = backtestRangeMode;
        this.fee = fee;
        this.slippage = slippage;
        this.capital = capital;
        this.rebalanceCycle = rebalanceCycle;
        this.maxHoldings = maxHoldings;
    }

    public void update(
            String startDate,
            String endDate,
            String backtestRangeMode,
            String fee,
            String slippage,
            String capital,
            String rebalanceCycle,
            String maxHoldings
    ) {
        this.startDate = startDate;
        this.endDate = endDate;
        this.backtestRangeMode = backtestRangeMode;
        this.fee = fee;
        this.slippage = slippage;
        this.capital = capital;
        this.rebalanceCycle = rebalanceCycle;
        this.maxHoldings = maxHoldings;
    }
}
