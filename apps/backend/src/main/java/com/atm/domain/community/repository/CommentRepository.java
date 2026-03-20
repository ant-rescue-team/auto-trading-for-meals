package com.atm.domain.community.repository;

import com.atm.domain.community.entity.Comment;
import com.atm.domain.community.entity.Post;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {
    // 최상위 댓글만 가져옴 (대댓글은 children으로 자동 로드)
    List<Comment> findByPostAndParentIsNullOrderByIdAsc(Post post);
    int countByPost(Post post);
}
