package com.atm.domain.user.repository;

import com.atm.domain.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    // 소셜 로그인 시 기존 유저 확인용
    Optional<User> findByProviderAndSocialId(String provider, String socialId);

    // 닉네임 중복 체크를 위한 메서드
    boolean existsByNickname(String nickname);
}