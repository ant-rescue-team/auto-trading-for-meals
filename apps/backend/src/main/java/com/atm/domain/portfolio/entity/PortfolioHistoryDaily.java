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

    @Column(name = "stock_value", nullable = false, precision = 24, scale = 4)
    private BigDecimal stockValue = BigDecimal.ZERO;

    @Builder
    public PortfolioHistoryDaily(
            PortfolioAccount portfolio,
            LocalDate tradeDate,
            BigDecimal totalAsset,
            BigDecimal stockValue
    ) {
        this.portfolio = portfolio;
        this.tradeDate = tradeDate;
        this.totalAsset = totalAsset != null ? totalAsset.setScale(4, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        this.stockValue = stockValue != null ? stockValue.setScale(4, RoundingMode.HALF_UP) : BigDecimal.ZERO;
    }

    public void updateSnapshot(BigDecimal totalAsset, BigDecimal stockValue) {
        if (totalAsset == null) {
            this.totalAsset = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        } else {
            this.totalAsset = totalAsset.setScale(4, RoundingMode.HALF_UP);
        }
        if (stockValue == null) {
            this.stockValue = BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        } else {
            this.stockValue = stockValue.setScale(4, RoundingMode.HALF_UP);
        }
    }
}
