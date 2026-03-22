package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyBacktest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StrategyBacktestRepository extends JpaRepository<StrategyBacktest, Long> {

    Optional<StrategyBacktest> findByPublicId(String publicId);

    Optional<StrategyBacktest> findTopByUserIdAndStrategyDraftIdAndStatusOrderByRequestedAtDesc(
            Long userId,
            Long strategyDraftId,
            String status
    );

    Optional<StrategyBacktest> findTopByUserIdAndRequestHashAndStatusInOrderByRequestedAtDesc(
            Long userId,
            String requestHash,
            Iterable<String> statuses
    );
}
