package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyBacktest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StrategyBacktestRepository extends JpaRepository<StrategyBacktest, Long> {

    Optional<StrategyBacktest> findByPublicId(String publicId);

    Optional<StrategyBacktest> findByPublicIdAndUserId(String publicId, Long userId);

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

    Optional<StrategyBacktest> findTopByUserIdAndStatusInOrderByRequestedAtDesc(
            Long userId,
            Iterable<String> statuses
    );

    List<StrategyBacktest> findByUserIdAndStrategyDraftIdOrderByRequestedAtDesc(
            Long userId,
            Long strategyDraftId,
            Pageable pageable
    );

    @Query("select b.user.id from StrategyBacktest b where b.publicId = :publicId")
    Optional<Long> findUserIdByPublicId(@Param("publicId") String publicId);

    @Query("select b.strategyDraft.name from StrategyBacktest b where b.publicId = :publicId")
    Optional<String> findStrategyNameByPublicId(@Param("publicId") String publicId);
}
