package com.atm.domain.community.repository;

import com.atm.domain.community.entity.Post;
import com.atm.domain.community.entity.PostLike;
import com.atm.domain.community.entity.PostLikeId;
import com.atm.domain.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PostLikeRepository extends JpaRepository<PostLike, PostLikeId> {
    Optional<PostLike> findByPostAndUser(Post post, User user);
    int countByPost(Post post);
    boolean existsByPostAndUser(Post post, User user);
}
