package com.atm.domain.glossary.repository;

import com.atm.domain.glossary.entity.GlossaryBookmark;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GlossaryBookmarkRepository extends JpaRepository<GlossaryBookmark, Long> {

    @Query("SELECT gb.glossary.id FROM GlossaryBookmark gb WHERE gb.user.id = :userId")
    List<String> findGlossaryIdsByUserId(@Param("userId") Long userId);

    boolean existsByUserIdAndGlossaryId(Long userId, String glossaryId);

    void deleteByUserIdAndGlossaryId(Long userId, String glossaryId);
}
