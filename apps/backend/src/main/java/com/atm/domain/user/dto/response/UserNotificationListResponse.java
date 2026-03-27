package com.atm.domain.user.dto.response;

import java.util.List;

public record UserNotificationListResponse(
        long unreadCount,
        List<NotificationItem> notifications
) {
    public record NotificationItem(
            Long id,
            String notificationType,
            String title,
            String message,
            String resourceType,
            String resourceId,
            boolean read,
            String createdAt
    ) {
    }
}
