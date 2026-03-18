package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategyDraft;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StrategyDraftRepository extends JpaRepository<StrategyDraft, Long> {

    List<StrategyDraft> findByUserIdOrderByDisplayOrderAsc(Long userId);

    Optional<StrategyDraft> findByUserIdAndClientId(Long userId, String clientId);

    Optional<StrategyDraft> findByUserIdAndId(Long userId, Long id);
}
