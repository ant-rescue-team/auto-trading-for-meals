package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.entity.StrategyBacktestEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StrategyBacktestEventRepository extends JpaRepository<StrategyBacktestEvent, Long> {

    List<StrategyBacktestEvent> findByBacktestOrderByEventDateAscIdAsc(StrategyBacktest backtest);

    void deleteByBacktest(StrategyBacktest backtest);
}
