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
    }

    public void updatePerformance(BigDecimal totalAsset, BigDecimal cumulativeReturn, BigDecimal mdd, BigDecimal winRate) {
        if (totalAsset != null) {
            this.totalAsset = totalAsset.setScale(4, RoundingMode.HALF_UP);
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
