package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategySymbolDailyFeature;
import com.atm.domain.strategy.entity.StrategySymbolDailyFeatureId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface StrategySymbolDailyFeatureRepository extends JpaRepository<StrategySymbolDailyFeature, StrategySymbolDailyFeatureId> {

    List<StrategySymbolDailyFeature> findBySymbolIdInAndTradeDateAndWindowDaysIn(
            List<Long> symbolIds,
            LocalDate tradeDate,
            List<Integer> windowDays
    );
}
