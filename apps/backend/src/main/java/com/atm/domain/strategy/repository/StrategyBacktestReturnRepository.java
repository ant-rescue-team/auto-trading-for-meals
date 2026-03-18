package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.entity.StrategyBacktestReturn;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface StrategyBacktestReturnRepository extends JpaRepository<StrategyBacktestReturn, Long> {

    List<StrategyBacktestReturn> findByBacktestOrderByTradeDateAsc(StrategyBacktest backtest);

    List<StrategyBacktestReturn> findByBacktestAndTradeDateBetweenOrderByTradeDateAsc(
            StrategyBacktest backtest,
            LocalDate from,
            LocalDate to
    );

    List<StrategyBacktestReturn> findByBacktestAndTradeDateGreaterThanEqualOrderByTradeDateAsc(
            StrategyBacktest backtest,
            LocalDate from
    );

    List<StrategyBacktestReturn> findByBacktestAndTradeDateLessThanEqualOrderByTradeDateAsc(
            StrategyBacktest backtest,
            LocalDate to
    );

    void deleteByBacktest(StrategyBacktest backtest);
}
