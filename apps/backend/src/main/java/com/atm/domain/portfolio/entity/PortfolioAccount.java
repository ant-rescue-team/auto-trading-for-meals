package com.atm.domain.portfolio.entity;

import com.atm.domain.user.entity.User;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Entity
@Table(name = "portfolio_accounts")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PortfolioAccount extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "strategy_draft_id")
    private Long strategyDraftId; // strategy_draft 연동, FK constraints

    @Column(name = "trading_mode", nullable = false, length = 20)
    private String tradingMode; // PAPER, LIVE

    @Column(name = "total_asset", nullable = false, precision = 24, scale = 4)
    private BigDecimal totalAsset = BigDecimal.ZERO;

    @Column(nullable = false, precision = 24, scale = 4)
    private BigDecimal deposit = BigDecimal.ZERO;

    @Column(name = "stock_value", nullable = false, precision = 24, scale = 4)
    private BigDecimal stockValue = BigDecimal.ZERO;

    @Column(name = "initial_asset", nullable = false, precision = 24, scale = 4)
    private BigDecimal initialAsset = BigDecimal.ZERO;

    @Column(name = "today_pnl", precision = 24, scale = 4)
    private BigDecimal todayPnl = BigDecimal.ZERO;

    @Column(name = "today_pnl_rate", precision = 9, scale = 4)
    private BigDecimal todayPnlRate = BigDecimal.ZERO;

    @Column(name = "cumulative_return", nullable = false, precision = 9, scale = 4)
    private BigDecimal cumulativeReturn = BigDecimal.ZERO;

    @Column(nullable = false, precision = 9, scale = 4)
    private BigDecimal mdd = BigDecimal.ZERO;

    @Column(name = "win_rate", nullable = false, precision = 9, scale = 4)
    private BigDecimal winRate = BigDecimal.ZERO;

    @Column(nullable = false, length = 20)
    private String status = "RUNNING";

    @Builder
    public PortfolioAccount(User user, Long strategyDraftId, String tradingMode) {
        this.user = user;
        this.strategyDraftId = strategyDraftId;
        this.tradingMode = tradingMode;
        this.tradingMode = tradingMode;
        this.totalAsset = BigDecimal.ZERO;
        this.deposit = BigDecimal.ZERO;
        this.stockValue = BigDecimal.ZERO;
        this.initialAsset = BigDecimal.ZERO;
        this.todayPnl = BigDecimal.ZERO;
        this.todayPnlRate = BigDecimal.ZERO;
        this.cumulativeReturn = BigDecimal.ZERO;
        this.mdd = BigDecimal.ZERO;
        this.winRate = BigDecimal.ZERO;
    }

    public void initializeInitialAsset(BigDecimal initialAsset) {
        if (this.initialAsset != null && this.initialAsset.compareTo(BigDecimal.ZERO) > 0) {
            return;
        }
        if (initialAsset == null || initialAsset.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        this.initialAsset = initialAsset.setScale(4, RoundingMode.HALF_UP);
    }


    public void updatePerformance(BigDecimal deposit, BigDecimal stockValue, BigDecimal totalAsset, BigDecimal todayPnl, BigDecimal todayPnlRate, BigDecimal cumulativeReturn, BigDecimal mdd, BigDecimal winRate) {
        if (deposit != null) {
            this.deposit = deposit.setScale(4, RoundingMode.HALF_UP);
        }
        if (stockValue != null) {
            this.stockValue = stockValue.setScale(4, RoundingMode.HALF_UP);
        }
        if (totalAsset != null) {
            this.totalAsset = totalAsset.setScale(4, RoundingMode.HALF_UP);
        }
        if (todayPnl != null) {
            this.todayPnl = todayPnl.setScale(4, RoundingMode.HALF_UP);
        }
        if (todayPnlRate != null) {
            this.todayPnlRate = todayPnlRate.setScale(4, RoundingMode.HALF_UP);
        }
        if (cumulativeReturn != null) {
            this.cumulativeReturn = cumulativeReturn.setScale(4, RoundingMode.HALF_UP);
        }
        if (mdd != null) {
            this.mdd = mdd.setScale(4, RoundingMode.HALF_UP);
        }
        if (winRate != null) {
            this.winRate = winRate.setScale(4, RoundingMode.HALF_UP);
        }
    }

}
