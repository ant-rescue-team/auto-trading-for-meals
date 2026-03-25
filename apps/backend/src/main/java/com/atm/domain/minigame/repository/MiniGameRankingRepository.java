package com.atm.domain.minigame.repository;

import com.atm.domain.minigame.entity.MiniGameRanking;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MiniGameRankingRepository extends JpaRepository<MiniGameRanking, Long> {

    @EntityGraph(attributePaths = "user")
    List<MiniGameRanking> findAllByOrderByScoreDescCreatedAtAsc(Pageable pageable);
}
