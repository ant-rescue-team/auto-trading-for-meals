import apiClient from '@/lib/apiClient';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

export interface UserNotificationItem {
  id: number;
  notificationType: string;
  title: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  read: boolean;
  createdAt: string | null;
}

export interface UserNotificationListResult {
  unreadCount: number;
  notifications: UserNotificationItem[];
}

export const fetchMyNotifications = async (limit = 20): Promise<UserNotificationListResult> => {
  const response = await apiClient.get<ApiResponse<UserNotificationListResult>>('/api/users/notifications', {
    params: { limit },
  });
  return response.data.data;
};

export const markAllNotificationsRead = async (): Promise<void> => {
  await apiClient.patch('/api/users/notifications/read-all');
};

export const deleteMyNotification = async (notificationId: number): Promise<void> => {
  await apiClient.delete(`/api/users/notifications/${notificationId}`);
};

export const deleteAllMyNotifications = async (): Promise<void> => {
  await apiClient.delete('/api/users/notifications');
};
