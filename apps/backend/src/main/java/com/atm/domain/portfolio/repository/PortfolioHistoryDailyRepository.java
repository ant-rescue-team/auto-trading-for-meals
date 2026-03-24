package com.atm.domain.portfolio.repository;

import com.atm.domain.portfolio.entity.PortfolioHistoryDaily;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface PortfolioHistoryDailyRepository extends JpaRepository<PortfolioHistoryDaily, Long> {
    Optional<PortfolioHistoryDaily> findByPortfolioIdAndTradeDate(Long portfolioId, LocalDate tradeDate);
}
