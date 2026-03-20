package com.atm.domain.portfolio.repository;

import com.atm.domain.portfolio.entity.PortfolioAccount;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PortfolioAccountRepository extends JpaRepository<PortfolioAccount, Long> {
}
