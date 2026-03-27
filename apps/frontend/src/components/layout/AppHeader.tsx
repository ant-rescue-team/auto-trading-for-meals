'use client';

import SearchBar from '@/components/layout/SearchBar';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { logout as apiLogout } from '@/domains/auth/api/authApi';
import { getMyProfile } from '@/domains/user/api/userApi';
import {
  deleteAllMyNotifications,
  deleteMyNotification,
  fetchMyNotifications,
  markAllNotificationsRead,
  UserNotificationItem,
} from '@/domains/user/api/userNotificationApi';
import { clearAccessToken, getAccessToken } from '@/lib/authToken';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bell, Trash2 } from 'lucide-react';
import { backtestProgressNotificationManager } from '@/domains/strategy/api/BacktestProgressNotificationManager';

export default function AppHeader() {
  const { user, setUser, logout: storeLogout } = useAuthStore();
  const router = useRouter();
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isNotificationLoading, setIsNotificationLoading] = useState(false);
  const [deletingNotificationIds, setDeletingNotificationIds] = useState<number[]>([]);
  const [isDeletingAllNotifications, setIsDeletingAllNotifications] = useState(false);
  const notificationBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      return;
    }

    getMyProfile()
      .then((profile) => {
        setUser(profile);
      })
      .catch(() => {
        clearAccessToken();
        storeLogout();
        router.replace('/login');
      });
  }, [router, setUser, storeLogout]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        const data = await fetchMyNotifications(20);
        if (cancelled) return;
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      } catch {
        if (cancelled) return;
        setNotifications([]);
        setUnreadCount(0);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const unsubscribe = backtestProgressNotificationManager.subscribeTerminal(() => {
      setUnreadCount((prev) => prev + 1);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isNotificationOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (!notificationBoxRef.current) return;
      if (!notificationBoxRef.current.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isNotificationOpen]);

  const handleLogout = async () => {
    try {
      await apiLogout();
    } finally {
      clearAccessToken();
      storeLogout();
      router.push('/');
    }
  };

  const openNotifications = async () => {
    setIsNotificationOpen(true);
    setIsNotificationLoading(true);
    try {
      const data = await fetchMyNotifications(20);
      setNotifications(data.notifications);
      if (data.unreadCount > 0) {
        await markAllNotificationsRead();
        setUnreadCount(0);
        setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      } else {
        setUnreadCount(0);
      }
    } catch {
      // no-op
    } finally {
      setIsNotificationLoading(false);
    }
  };

  const handleNotificationButtonClick = () => {
    if (!isNotificationOpen) {
      void openNotifications();
      return;
    }
    setIsNotificationOpen(false);
  };

  const formatNotificationDate = (value: string | null): string => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('ko-KR', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleDeleteNotification = async (notificationId: number) => {
    if (deletingNotificationIds.includes(notificationId)) {
      return;
    }
    const targetNotification = notifications.find((item) => item.id === notificationId);
    setDeletingNotificationIds((prev) => [...prev, notificationId]);

    try {
      await deleteMyNotification(notificationId);
      setNotifications((prev) => prev.filter((item) => item.id !== notificationId));
      if (targetNotification && !targetNotification.read) {
        setUnreadCount((prev) => Math.max(prev - 1, 0));
      }
    } catch {
      // no-op
    } finally {
      setDeletingNotificationIds((prev) => prev.filter((id) => id !== notificationId));
    }
  };

  const handleDeleteAllNotifications = async () => {
    if (isDeletingAllNotifications || notifications.length === 0) {
      return;
    }
    setIsDeletingAllNotifications(true);
    try {
      await deleteAllMyNotifications();
      setNotifications([]);
      setUnreadCount(0);
      setDeletingNotificationIds([]);
    } catch {
      // no-op
    } finally {
      setIsDeletingAllNotifications(false);
    }
  };

  const resolveNotificationTargetPath = (item: UserNotificationItem): string | null => {
    if (item.resourceType === 'TRADING_SESSION') {
      return '/broker';
    }

    if (item.resourceType === 'COMMUNITY_POST') {
      if (!item.resourceId) {
        return '/community';
      }
      return `/community/${item.resourceId}`;
    }

    if (item.resourceType === 'BACKTEST') {
      if (!item.resourceId) {
        return '/strategy';
      }
      const params = new URLSearchParams({
        restoreFrom: 'market-data-backtest',
        restoreBacktestId: item.resourceId,
      });
      return `/strategy?${params.toString()}`;
    }

    return null;
  };

  const handleNotificationClick = (item: UserNotificationItem) => {
    const targetPath = resolveNotificationTargetPath(item);
    if (!targetPath) {
      return;
    }
    setIsNotificationOpen(false);
    router.push(targetPath);
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-100 bg-white px-4">
      <div className="w-full max-w-xl flex-1">
        <SearchBar />
      </div>

      {user && (
        <div className="ml-4 flex flex-shrink-0 items-center gap-3">
          <div ref={notificationBoxRef} className="relative">
            <button
              type="button"
              onClick={handleNotificationButtonClick}
              className="relative cursor-pointer rounded-full border border-zinc-200 bg-white p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              title="알림"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] leading-none font-bold text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {isNotificationOpen && (
              <div className="absolute top-11 right-0 z-20 w-80 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
                  <span className="text-sm font-bold text-zinc-800">알림</span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAllNotifications()}
                    disabled={isNotificationLoading || isDeletingAllNotifications || notifications.length === 0}
                    className="cursor-pointer rounded px-2 py-1 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                    title="알림 전체삭제"
                  >
                    전체삭제
                  </button>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {isNotificationLoading ? (
                    <div className="px-4 py-6 text-center text-xs text-zinc-500">불러오는 중...</div>
                  ) : notifications.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-zinc-500">알림이 없습니다.</div>
                  ) : (
                    notifications.map((item) => (
                      (() => {
                        const targetPath = resolveNotificationTargetPath(item);
                        const isClickable = Boolean(targetPath);
                        return (
                      <div
                        key={item.id}
                        onClick={() => handleNotificationClick(item)}
                        className={`border-b border-zinc-100 px-4 py-3 last:border-b-0 ${item.read ? 'bg-white' : 'bg-amber-50/40'} ${isClickable ? 'cursor-pointer hover:bg-zinc-50' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-sm font-semibold text-zinc-900">{item.title}</div>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleDeleteNotification(item.id);
                            }}
                            disabled={isDeletingAllNotifications || deletingNotificationIds.includes(item.id)}
                            className="cursor-pointer rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                            title="알림 삭제"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div className="mt-1 text-xs text-zinc-600">{item.message}</div>
                        <div className="mt-2 text-[11px] text-zinc-400">{formatNotificationDate(item.createdAt)}</div>
                      </div>
                        );
                      })()
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 유동적 길이의 프로필 버튼 */}
          <div className="flex items-center justify-center rounded-full bg-zinc-100 px-4 py-1.5 text-sm font-bold whitespace-nowrap text-[var(--color-oatmeal-brown)]">
            {user?.nickname || '사용자'} 님
          </div>

          {/* 로그아웃 버튼 */}
          <button
            onClick={handleLogout}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            title="로그아웃"
          >
            로그아웃
          </button>
        </div>
      )}
    </header>
  );
}
