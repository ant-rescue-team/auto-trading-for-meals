'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { getAccessToken } from '@/lib/authToken';
import { backtestProgressNotificationManager } from '@/domains/strategy/api/BacktestProgressNotificationManager';

export function StrategyBacktestGlobalNotificationBridge() {
  const userId = useAuthStore((state) => state.user?.id);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);

  useEffect(() => {
    const token = getAccessToken();
    if (!isLoggedIn || !userId || !token) {
      backtestProgressNotificationManager.disconnect();
      return;
    }

    backtestProgressNotificationManager.ensureConnected();
  }, [isLoggedIn, userId]);

  return null;
}
