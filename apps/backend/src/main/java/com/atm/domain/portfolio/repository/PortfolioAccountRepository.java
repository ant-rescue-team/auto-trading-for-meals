package com.atm.domain.portfolio.repository;

import com.atm.domain.portfolio.entity.PortfolioAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PortfolioAccountRepository extends JpaRepository<PortfolioAccount, Long> {
    List<PortfolioAccount> findByTradingMode(String tradingMode);
}
