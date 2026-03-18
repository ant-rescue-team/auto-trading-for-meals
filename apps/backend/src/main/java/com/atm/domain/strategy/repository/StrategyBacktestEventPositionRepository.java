package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyBacktestEvent;
import com.atm.domain.strategy.entity.StrategyBacktestEventPosition;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StrategyBacktestEventPositionRepository extends JpaRepository<StrategyBacktestEventPosition, Long> {

    List<StrategyBacktestEventPosition> findByEventInOrderByEventIdAscCodeAsc(List<StrategyBacktestEvent> events);
}
