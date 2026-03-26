package com.atm.domain.portfolio.repository;

import com.atm.domain.portfolio.entity.PortfolioAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PortfolioAccountRepository extends JpaRepository<PortfolioAccount, Long> {
    List<PortfolioAccount> findByTradingMode(String tradingMode);

    List<PortfolioAccount> findByTradingModeAndUser_IdIn(String tradingMode, Collection<Long> userIds);

    Optional<PortfolioAccount> findFirstByStrategyDraftIdOrderByUpdatedAtDesc(Long strategyDraftId);

    Optional<PortfolioAccount> findFirstByUser_IdAndTradingModeOrderByUpdatedAtDesc(Long userId, String tradingMode);
}

