'use client';

import React, { useEffect, useState } from 'react';
import LeaderboardHeader from '@/domains/leaderboard/components/LeaderboardHeader';
import LeaderboardTable from '@/domains/leaderboard/components/LeaderboardTable';
import { useAuthStore } from '@/domains/auth/store/authStore';
import {
  getLeaderboardStats,
  type LeaderboardTradingMode,
} from '@/domains/leaderboard/api/leaderboardApi';
import { LeaderboardStats } from '@/domains/leaderboard/types/leaderboard';

const DEFAULT_STATS: LeaderboardStats = {
  participantsCount: 0,
  disclosureRate: 0,
  asOfDate: null,
};

export default function LeaderboardPage() {
  const authUser = useAuthStore((state) => state.user);
  const currentUserId = authUser?.id != null ? String(authUser.id) : undefined;
  const [activeTradingMode, setActiveTradingMode] = useState<LeaderboardTradingMode>('PAPER');
  const [stats, setStats] = useState<LeaderboardStats>(DEFAULT_STATS);
  const [participantsCount, setParticipantsCount] = useState(0);

  const handleTradingModeChange = (mode: LeaderboardTradingMode) => {
    setActiveTradingMode(mode);
    setParticipantsCount(0);
  };

  useEffect(() => {
    let cancelled = false;
    const fetchStats = async () => {
      try {
        const data = await getLeaderboardStats(activeTradingMode);
        if (cancelled) {
          return;
        }
        setStats({
          participantsCount: data.participantsCount ?? 0,
          disclosureRate: Number(data.disclosureRate ?? 0),
          asOfDate: data.asOfDate,
        });
      } catch (error) {
        if (!cancelled) {
          console.error('[Leaderboard] 통계 조회 실패:', error);
          setStats(DEFAULT_STATS);
        }
      }
    };

    void fetchStats();
    return () => {
      cancelled = true;
    };
  }, [activeTradingMode]);

  const tradingModeLabel = activeTradingMode === 'PAPER' ? '모의투자' : '실전투자';

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-8">
      <LeaderboardHeader
        stats={{ ...stats, participantsCount }}
        tradingModeLabel={tradingModeLabel}
      />
      <LeaderboardTable
        currentUserId={currentUserId}
        onTradingModeChange={handleTradingModeChange}
        onParticipantsCountChange={setParticipantsCount}
      />
    </div>
  );
}
