package com.atm.domain.minigame.repository;

import com.atm.domain.minigame.entity.MiniGameRanking;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MiniGameRankingRepository extends JpaRepository<MiniGameRanking, Long> {

    @Query(value = """
            SELECT * FROM (
                SELECT DISTINCT ON (mgr.user_id) mgr.*
                FROM mini_game_rankings mgr
                ORDER BY mgr.user_id, mgr.score DESC, mgr.updated_at ASC, mgr.id ASC
            ) best
            ORDER BY best.score DESC, best.updated_at ASC, best.id ASC
            LIMIT :limit
            """, nativeQuery = true)
    List<MiniGameRanking> findTopRankingsDistinctUsers(@Param("limit") int limit);

    @EntityGraph(attributePaths = "user")
    Optional<MiniGameRanking> findFirstByUserIdOrderByScoreDescUpdatedAtAscIdAsc(Long userId);
}
