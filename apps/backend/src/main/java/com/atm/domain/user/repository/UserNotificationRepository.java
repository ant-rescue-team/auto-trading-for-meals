package com.atm.domain.user.repository;

import com.atm.domain.user.entity.UserNotification;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;

public interface UserNotificationRepository extends JpaRepository<UserNotification, Long> {

    List<UserNotification> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    long countByUserIdAndIsReadFalse(Long userId);

    boolean existsByEventKey(String eventKey);

    @Modifying
    @Query("update UserNotification n set n.isRead = true, n.readAt = :readAt where n.user.id = :userId and n.isRead = false")
    int markAllAsReadByUserId(@Param("userId") Long userId, @Param("readAt") OffsetDateTime readAt);

    long deleteByIdAndUserId(Long id, Long userId);

    long deleteByUserId(Long userId);
}
