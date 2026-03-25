package com.atm.domain.portfolio.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

@Entity
@Table(name = "portfolio_history_daily")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PortfolioHistoryDaily {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    private PortfolioAccount portfolio;

    @Column(name = "trade_date", nullable = false)
    private LocalDate tradeDate;

    @Column(name = "total_asset", nullable = false, precision = 24, scale = 4)
    private BigDecimal totalAsset;

    @Builder
    public PortfolioHistoryDaily(PortfolioAccount portfolio, LocalDate tradeDate, BigDecimal totalAsset) {
        this.portfolio = portfolio;
        this.tradeDate = tradeDate;
        this.totalAsset = totalAsset;
    }

    public void updateTotalAsset(BigDecimal totalAsset) {
        if (totalAsset == null) {
            return;
        }
        this.totalAsset = totalAsset.setScale(4, RoundingMode.HALF_UP);
    }
}
