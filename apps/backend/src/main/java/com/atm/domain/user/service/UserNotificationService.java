package com.atm.domain.user.service;

import com.atm.domain.user.dto.response.UserNotificationListResponse;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.entity.UserNotification;
import com.atm.domain.user.repository.UserNotificationRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@Slf4j
public class UserNotificationService {

    private static final int DEFAULT_LIMIT = 20;
    private static final int MAX_LIMIT = 50;
    private static final DateTimeFormatter SHORT_DATE_FORMATTER = DateTimeFormatter.ofPattern("MM/dd");
    private static final Set<String> TERMINAL_NOTIFY_STATUSES = Set.of(
            "COMPLETED",
            "SUCCESS",
            "SUCCEEDED",
            "PREPARED",
            "FAILED",
            "CANCELED",
            "CANCELLED"
    );

    private final UserNotificationRepository userNotificationRepository;
    private final EntityManager entityManager;

    @Transactional
    public void createBacktestTerminalNotification(
            Long userId,
            String backtestPublicId,
            String strategyName,
            String status,
            String fallbackMessage
    ) {
        if (backtestPublicId == null || backtestPublicId.isBlank()) {
            return;
        }

        String normalizedStatus = normalizeStatus(status);
        if (!TERMINAL_NOTIFY_STATUSES.contains(normalizedStatus)) {
            return;
        }
        if (userId == null || userId <= 0L) {
            log.warn("[UserNotification] skipped terminal notification due to missing userId backtestId={} status={}",
                    backtestPublicId,
                    normalizedStatus);
            return;
        }

        String eventKey = "BACKTEST:%s:%s".formatted(backtestPublicId, normalizedStatus);
        if (userNotificationRepository.existsByEventKey(eventKey)) {
            return;
        }

        String title = resolveTitle(normalizedStatus);
        String message = resolveMessage(strategyName, fallbackMessage, normalizedStatus);
        User userReference = entityManager.getReference(User.class, userId);

        try {
            userNotificationRepository.save(UserNotification.builder()
                    .user(userReference)
                    .notificationType("BACKTEST_TERMINAL")
                    .title(truncate(title, 120))
                    .message(truncate(message, 255))
                    .resourceType("BACKTEST")
                    .resourceId(backtestPublicId)
                    .eventKey(eventKey)
                    .build());
        } catch (DataIntegrityViolationException exception) {
            log.debug("[UserNotification] duplicate notification ignored eventKey={} reason={}",
                    eventKey,
                    exception.getMessage());
        }
    }

    public UserNotificationListResponse getMyNotifications(Long userId, Integer limit) {
        requireAuthenticated(userId);
        int normalizedLimit = normalizeLimit(limit);
        long unreadCount = userNotificationRepository.countByUserIdAndIsReadFalse(userId);
        List<UserNotificationListResponse.NotificationItem> notifications = userNotificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, normalizedLimit))
                .stream()
                .map(notification -> new UserNotificationListResponse.NotificationItem(
                        notification.getId(),
                        notification.getNotificationType(),
                        notification.getTitle(),
                        notification.getMessage(),
                        notification.getResourceType(),
                        notification.getResourceId(),
                        notification.isRead(),
                        notification.getCreatedAt() != null ? notification.getCreatedAt().toString() : null
                ))
                .toList();
        return new UserNotificationListResponse(unreadCount, notifications);
    }

    @Transactional
    public void markAllAsRead(Long userId) {
        requireAuthenticated(userId);
        userNotificationRepository.markAllAsReadByUserId(userId, OffsetDateTime.now());
    }

    @Transactional
    public void deleteMyNotification(Long userId, Long notificationId) {
        requireAuthenticated(userId);
        long deletedCount = userNotificationRepository.deleteByIdAndUserId(notificationId, userId);
        if (deletedCount == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found");
        }
    }

    @Transactional
    public void deleteAllMyNotifications(Long userId) {
        requireAuthenticated(userId);
        userNotificationRepository.deleteByUserId(userId);
    }

    @Transactional
    public void createTomorrowRebalancePlanNotification(
            Long userId,
            Long sessionId,
            Long strategyId,
            String strategyName,
            String tradingMode,
            LocalDate rebalanceDate,
            int enqueuedCount
    ) {
        requireAuthenticated(userId);
        if (sessionId == null || sessionId <= 0L || rebalanceDate == null) {
            return;
        }

        String safeStrategyName = (strategyName != null && !strategyName.isBlank())
                ? strategyName.trim()
                : "전략#" + (strategyId != null ? strategyId : "-");
        String dateLabel = rebalanceDate.format(SHORT_DATE_FORMATTER);
        int safeEnqueuedCount = Math.max(enqueuedCount, 0);
        String tradingModeLabel = resolveTradingModeLabel(tradingMode);

        String title = "리밸런싱 주문안 자동 갱신";
        String message = "[%s][%s] %s 장 시작 리밸런싱 주문안 %d건을 갱신했습니다."
                .formatted(tradingModeLabel, safeStrategyName, dateLabel, safeEnqueuedCount);
        String eventKey = "TRADING:REBALANCE_REFRESH:%d:%d:%s".formatted(userId, sessionId, rebalanceDate);

        if (userNotificationRepository.existsByEventKey(eventKey)) {
            return;
        }

        User userReference = entityManager.getReference(User.class, userId);
        try {
            userNotificationRepository.save(UserNotification.builder()
                    .user(userReference)
                    .notificationType("TRADING_REBALANCE_REFRESH")
                    .title(truncate(title, 120))
                    .message(truncate(message, 255))
                    .resourceType("TRADING_SESSION")
                    .resourceId(sessionId.toString())
                    .eventKey(eventKey)
                    .build());
        } catch (DataIntegrityViolationException exception) {
            log.debug("[UserNotification] duplicate rebalance refresh notification ignored eventKey={} reason={}",
                    eventKey,
                    exception.getMessage());
        }
    }

    @Transactional
    public void createBatchOpenBuySummaryNotification(
            Long userId,
            Long sessionId,
            Long strategyId,
            String tradingMode,
            LocalDate tradingDate,
            int totalOrderCount,
            int filledOrderCount,
            int failedOrderCount,
            long filledQuantity
    ) {
        requireAuthenticated(userId);
        if (sessionId == null || sessionId <= 0L || tradingDate == null || totalOrderCount <= 0) {
            return;
        }

        String strategyLabel = strategyId != null ? "전략#" + strategyId : "전략";
        String dateLabel = tradingDate.format(SHORT_DATE_FORMATTER);
        String tradingModeLabel = resolveTradingModeLabel(tradingMode);
        int safeFilledOrderCount = Math.max(filledOrderCount, 0);
        int safeFailedOrderCount = Math.max(failedOrderCount, 0);
        long safeFilledQuantity = Math.max(filledQuantity, 0L);

        String title = "장시작 매수 체결 요약";
        String message = "[%s][%s] %s 장시작 매수 %d건 중 %d건 체결(%d주), 미체결/실패 %d건"
                .formatted(
                        tradingModeLabel,
                        strategyLabel,
                        dateLabel,
                        totalOrderCount,
                        safeFilledOrderCount,
                        safeFilledQuantity,
                        safeFailedOrderCount
                );
        String eventKey = "TRADING:BATCH_OPEN_BUY_SUMMARY:%d:%d:%s"
                .formatted(userId, sessionId, tradingDate);
        if (userNotificationRepository.existsByEventKey(eventKey)) {
            return;
        }

        User userReference = entityManager.getReference(User.class, userId);
        try {
            userNotificationRepository.save(UserNotification.builder()
                    .user(userReference)
                    .notificationType("TRADING_BATCH_OPEN_BUY_SUMMARY")
                    .title(truncate(title, 120))
                    .message(truncate(message, 255))
                    .resourceType("TRADING_SESSION")
                    .resourceId(sessionId.toString())
                    .eventKey(eventKey)
                    .build());
        } catch (DataIntegrityViolationException exception) {
            log.debug("[UserNotification] duplicate batch-open buy summary ignored eventKey={} reason={}",
                    eventKey,
                    exception.getMessage());
        }
    }

    @Transactional
    public void createCommunityPostCommentNotification(
            Long postOwnerUserId,
            Long postId,
            Long commentId,
            Long commenterUserId,
            String commenterNickname,
            String postTitle
    ) {
        requireAuthenticated(postOwnerUserId);
        if (postId == null || postId <= 0L || commentId == null || commentId <= 0L) {
            return;
        }
        if (postOwnerUserId.equals(commenterUserId)) {
            return;
        }

        String safeCommenterName = (commenterNickname != null && !commenterNickname.isBlank())
                ? commenterNickname.trim()
                : "누군가";
        String safePostTitle = (postTitle != null && !postTitle.isBlank())
                ? postTitle.trim()
                : "내 게시글";
        String title = "내 게시글에 새 댓글";
        String message = "%s님이 [%s] 글에 댓글을 남겼습니다."
                .formatted(safeCommenterName, safePostTitle);
        String eventKey = "COMMUNITY:POST_COMMENT:%d".formatted(commentId);

        if (userNotificationRepository.existsByEventKey(eventKey)) {
            return;
        }

        User userReference = entityManager.getReference(User.class, postOwnerUserId);
        try {
            userNotificationRepository.save(UserNotification.builder()
                    .user(userReference)
                    .notificationType("COMMUNITY_POST_COMMENT")
                    .title(truncate(title, 120))
                    .message(truncate(message, 255))
                    .resourceType("COMMUNITY_POST")
                    .resourceId(postId.toString())
                    .eventKey(eventKey)
                    .build());
        } catch (DataIntegrityViolationException exception) {
            log.debug("[UserNotification] duplicate community comment notification ignored eventKey={} reason={}",
                    eventKey,
                    exception.getMessage());
        }
    }

    private int normalizeLimit(Integer limit) {
        if (limit == null) {
            return DEFAULT_LIMIT;
        }
        return Math.min(Math.max(limit, 1), MAX_LIMIT);
    }

    private String normalizeStatus(String status) {
        if (status == null || status.isBlank()) {
            return "UNKNOWN";
        }
        return status.trim().toUpperCase();
    }

    private String resolveTradingModeLabel(String tradingMode) {
        if (tradingMode == null || tradingMode.isBlank()) {
            return "자동매매";
        }
        String normalized = tradingMode.trim().toUpperCase();
        return switch (normalized) {
            case "PAPER" -> "모의투자";
            case "LIVE" -> "실전투자";
            default -> "자동매매";
        };
    }

    private String resolveTitle(String status) {
        return switch (status) {
            case "COMPLETED", "SUCCESS", "SUCCEEDED", "PREPARED" -> "백테스트 완료";
            case "FAILED" -> "백테스트 실패";
            case "CANCELED", "CANCELLED" -> "백테스트 취소";
            default -> "백테스트 상태 변경";
        };
    }

    private String resolveMessage(String strategyName, String fallbackMessage, String status) {
        String baseName = strategyName != null && !strategyName.isBlank()
                ? strategyName.trim()
                : "전략";
        if (fallbackMessage != null && !fallbackMessage.isBlank()) {
            return "[%s] %s".formatted(baseName, fallbackMessage.trim());
        }
        return switch (status) {
            case "COMPLETED", "SUCCESS", "SUCCEEDED", "PREPARED" -> "[%s] 백테스트가 완료되었습니다.".formatted(baseName);
            case "FAILED" -> "[%s] 백테스트가 실패했습니다.".formatted(baseName);
            case "CANCELED", "CANCELLED" -> "[%s] 백테스트가 취소되었습니다.".formatted(baseName);
            default -> "[%s] 백테스트 상태가 변경되었습니다.".formatted(baseName);
        };
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return "";
        }
        if (value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }

    private void requireAuthenticated(Long userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
    }
}
