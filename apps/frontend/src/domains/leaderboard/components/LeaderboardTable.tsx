'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { LeaderboardUser } from '../types/leaderboard';
import LeaderboardRow from './LeaderboardRow';
import LeaderboardControls from './LeaderboardControls';
import { Info } from 'lucide-react';
import {
  getLeaderboard,
  getLeaderboardDisclosure,
  type LeaderboardPeriodType,
  type LeaderboardSortBy,
  type LeaderboardTradingMode,
  updateLeaderboardDisclosure,
} from '../api/leaderboardApi';

import TopPodium from './TopPodium';

interface LeaderboardTableProps {
  currentUserId?: string;
  onTradingModeChange?: (mode: LeaderboardTradingMode) => void;
  onParticipantsCountChange?: (count: number) => void;
}

const toApiPeriodType = (tab: '주간' | '월간' | '누적'): LeaderboardPeriodType => {
  if (tab === '주간') {
    return 'WEEKLY';
  }
  if (tab === '월간') {
    return 'MONTHLY';
  }
  return 'ALL_TIME';
};

const toApiSortBy = (sortOption: '수익률' | '승률' | 'MDD'): LeaderboardSortBy => {
  if (sortOption === '승률') {
    return 'WIN_RATE';
  }
  if (sortOption === 'MDD') {
    return 'MDD';
  }
  return 'RETURN_RATE';
};

export default function LeaderboardTable({
  currentUserId,
  onTradingModeChange,
  onParticipantsCountChange,
}: LeaderboardTableProps) {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [disclosure, setDisclosure] = useState<{ PAPER: boolean; LIVE: boolean }>({
    PAPER: true,
    LIVE: true,
  });
  const [isDisclosureLoading, setIsDisclosureLoading] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [activeTradingMode, setActiveTradingMode] = useState<LeaderboardTradingMode>('PAPER');
  const [activePeriodTab, setActivePeriodTab] = useState<'주간' | '월간' | '누적'>('누적');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<'수익률' | '승률' | 'MDD'>('수익률');

  useEffect(() => {
    onTradingModeChange?.(activeTradingMode);
  }, [activeTradingMode, onTradingModeChange]);

  useEffect(() => {
    let cancelled = false;
    const fetchDisclosure = async () => {
      try {
        const data = await getLeaderboardDisclosure();
        if (cancelled) {
          return;
        }
        setDisclosure({
          PAPER: data.paperPublic,
          LIVE: data.livePublic,
        });
      } catch (error) {
        if (!cancelled) {
          console.error('[Leaderboard] 공개 상태 조회 실패:', error);
        }
      }
    };

    void fetchDisclosure();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleDisclosure = async () => {
    const nextPublic = !disclosure[activeTradingMode];
    setIsDisclosureLoading(true);
    try {
      const data = await updateLeaderboardDisclosure(activeTradingMode, nextPublic);
      setDisclosure({
        PAPER: data.paperPublic,
        LIVE: data.livePublic,
      });
      setRefreshNonce((prev) => prev + 1);
    } catch (error) {
      console.error('[Leaderboard] 공개 상태 변경 실패:', error);
    } finally {
      setIsDisclosureLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const fetchLeaderboard = async () => {
      setIsLoading(true);
      setFetchError(null);
      try {
        const page = await getLeaderboard({
          periodType: toApiPeriodType(activePeriodTab),
          sortBy: toApiSortBy(sortOption),
          tradingMode: activeTradingMode,
          page: 0,
          size: 100,
        });

        if (cancelled) {
          return;
        }

        const mapped: LeaderboardUser[] = page.content.map((item) => ({
          id: String(item.userId),
          nickname: item.nickname,
          returnRate: Number(item.returnRate ?? 0),
          winRate: Number(item.winRate ?? 0),
          mdd: Number(item.mdd ?? 0),
          rankChange: item.rankChange ?? 0,
          rank: item.currentRank ?? 0,
        }));
        setUsers(mapped);
        onParticipantsCountChange?.(Number(page.totalElements ?? mapped.length));
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error('[Leaderboard] 랭킹 조회 실패:', error);
        setUsers([]);
        setFetchError('리더보드 데이터를 불러오지 못했습니다.');
        onParticipantsCountChange?.(0);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void fetchLeaderboard();

    return () => {
      cancelled = true;
    };
  }, [activePeriodTab, sortOption, activeTradingMode, refreshNonce, onParticipantsCountChange]);

  // Filter and Sort Logic
  const processedUsers = useMemo(() => {
    const sorted = [...users];

    // 1. Sorting first
    sorted.sort((a, b) => {
      if (sortOption === '수익률') {
        return b.returnRate - a.returnRate;
      } else if (sortOption === '승률') {
        return b.winRate - a.winRate;
      } else if (sortOption === 'MDD') {
        return a.mdd - b.mdd; // lower MDD is better
      }
      return 0;
    });

    // 2. Re-assign ranks based on the sorted full list to preserve original absolute ranks
    const ranked = sorted.map((u, index) => ({ ...u, rank: index + 1 }));

    // 3. Search Filter
    if (searchQuery.trim()) {
      return ranked.filter((u) => u.nickname.toLowerCase().includes(searchQuery.toLowerCase()));
    }

    return ranked;
  }, [users, searchQuery, sortOption]);

  const currentUserData = useMemo(() => {
    if (!currentUserId) return null;
    return users.find((u) => u.id === currentUserId) || null;
  }, [users, currentUserId]);

  const showPodium = !searchQuery.trim() && processedUsers.length > 0;
  const topUsers = showPodium ? processedUsers.slice(0, 3) : [];
  const tableUsers = showPodium ? processedUsers.slice(3) : processedUsers;

  return (
    <div className="relative flex flex-col gap-2">
      <LeaderboardControls
        activeTradingMode={activeTradingMode}
        onTradingModeChange={setActiveTradingMode}
        isDisclosurePublic={disclosure[activeTradingMode]}
        isDisclosureLoading={isDisclosureLoading}
        onDisclosureToggle={handleToggleDisclosure}
        activePeriodTab={activePeriodTab}
        onPeriodChange={setActivePeriodTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortOption={sortOption}
        onSortChange={setSortOption}
      />

      {showPodium && (
        <div
          className={`transition-all duration-500 ${isLoading || fetchError ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
        >
          <TopPodium topUsers={topUsers} currentUserId={currentUserId} />
        </div>
      )}

      {/* Sticky Top My Rank Bar */}
      {currentUserData && (
        <div className="sticky top-0 z-10 mb-6 w-full rounded-2xl shadow-md">
          <LeaderboardRow user={currentUserData} isCurrentUser={true} />
        </div>
      )}

      <div className="relative z-0 mb-4 w-full rounded-3xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-6">
        {/* Table Header */}
        <div className="mb-3 grid grid-cols-[80px_1fr_100px_100px_120px] items-center border-b border-zinc-100 px-4 pb-4 text-[13px] font-bold tracking-wider text-zinc-400 uppercase">
          <div className="text-center">Rank</div>
          <div className="ml-4 text-left">Trader</div>
          <div className="group relative cursor-help text-right">
            Win Rate
            <div className="pointer-events-none absolute -top-8 left-1/2 z-10 -translate-x-1/2 transform rounded bg-zinc-800 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100">
              전체 거래 중 이익이 발생한 비율
              <div className="absolute top-full left-1/2 -mt-1 h-2 w-2 -translate-x-1/2 rotate-45 transform bg-zinc-800"></div>
            </div>
          </div>
          <div className="group relative cursor-help text-right">
            MDD
            <div className="pointer-events-none absolute -top-8 left-1/2 z-10 -translate-x-1/2 transform rounded bg-zinc-800 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100">
              최대 낙폭
              <div className="absolute top-full left-1/2 -mt-1 h-2 w-2 -translate-x-1/2 rotate-45 transform bg-zinc-800"></div>
            </div>
          </div>
          <div className="group relative ml-auto w-fit cursor-help pr-4 text-right">
            Return
            <div className="pointer-events-none absolute -top-8 right-0 z-10 rounded bg-zinc-800 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100">
              전체 기간 누적 수익률
              <div className="absolute top-full right-4 -mt-1 h-2 w-2 translate-x-1/2 rotate-45 transform bg-zinc-800"></div>
            </div>
          </div>
        </div>

        {/* Table Body */}
        <div className="mt-2 flex flex-col gap-2 pb-2">
          {isLoading && (
            <div className="animate-pulse py-12 text-center font-medium text-zinc-400">
              명예의 전당을 불러오는 중입니다...
            </div>
          )}
          {!isLoading && fetchError && (
            <div className="py-12 text-center font-medium text-red-500">{fetchError}</div>
          )}
          {!isLoading &&
            !fetchError &&
            tableUsers.map((user) => (
              <LeaderboardRow key={user.id} user={user} isCurrentUser={currentUserId === user.id} />
            ))}
          {!isLoading && !fetchError && tableUsers.length === 0 && processedUsers.length === 0 && (
            <div className="py-12 text-center font-medium text-zinc-400">검색 결과가 없습니다.</div>
          )}
        </div>
      </div>

      {/* Footer Notice */}
      <div className="mt-2 flex items-center justify-end gap-1.5 px-2 text-xs font-semibold text-zinc-400">
        <Info className="h-3.5 w-3.5" />
        <span>수익률을 공개한 사용자만 명예의 전당에 이름이 올라갑니다.</span>
      </div>
    </div>
  );
}
