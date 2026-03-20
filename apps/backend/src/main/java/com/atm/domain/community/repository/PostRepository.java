package com.atm.domain.community.repository;

import com.atm.domain.community.entity.Post;
import com.atm.domain.community.entity.PostCategory;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PostRepository extends JpaRepository<Post, Long> {
    
    // 무한 스크롤용 - 커서(lastId)가 주어졌을 때 (카테고리 필터)
    @Query("SELECT p FROM Post p WHERE p.category = :category AND p.id < :lastId ORDER BY p.id DESC")
    Slice<Post> findByCategoryAndIdLessThanDesc(@Param("category") PostCategory category, @Param("lastId") Long lastId, Pageable pageable);
    
    // 무한 스크롤용 - 첫 페이지 조회 시 (카테고리 필터)
    Slice<Post> findByCategoryOrderByIdDesc(PostCategory category, Pageable pageable);

    // 전체 조회 - 커서(lastId)가 주어졌을 때 (카테고리 무관)
    @Query("SELECT p FROM Post p WHERE p.id < :lastId ORDER BY p.id DESC")
    Slice<Post> findByIdLessThanOrderByIdDesc(@Param("lastId") Long lastId, Pageable pageable);

    // 전체 조회 - 첫 페이지 (카테고리 무관)
    Slice<Post> findAllByOrderByIdDesc(Pageable pageable);
}
