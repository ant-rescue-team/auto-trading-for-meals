package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.entity.StrategyBacktestStock;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StrategyBacktestStockRepository extends JpaRepository<StrategyBacktestStock, Long> {

    List<StrategyBacktestStock> findByBacktestOrderByCodeAsc(StrategyBacktest backtest);

    void deleteByBacktest(StrategyBacktest backtest);
}
