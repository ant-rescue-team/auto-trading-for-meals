import apiClient from '@/lib/apiClient';
import axios from 'axios';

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
  try {
    const response = await apiClient.get<ApiResponse<UserNotificationListResult>>(
      '/api/users/notifications',
      {
        params: { limit },
      },
    );
    return response.data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return {
        unreadCount: 0,
        notifications: [],
      };
    }
    throw error;
  }
};

export const markAllNotificationsRead = async (): Promise<void> => {
  try {
    await apiClient.patch('/api/users/notifications/read-all');
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return;
    }
    throw error;
  }
};

export const deleteMyNotification = async (notificationId: number): Promise<void> => {
  try {
    await apiClient.delete(`/api/users/notifications/${notificationId}`);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return;
    }
    throw error;
  }
};

export const deleteAllMyNotifications = async (): Promise<void> => {
  try {
    await apiClient.delete('/api/users/notifications');
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return;
    }
    throw error;
  }
};
