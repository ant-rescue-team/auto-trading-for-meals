package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyBacktestDefaults;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StrategyBacktestDefaultsRepository extends JpaRepository<StrategyBacktestDefaults, Long> {

    Optional<StrategyBacktestDefaults> findByUserId(Long userId);
}
