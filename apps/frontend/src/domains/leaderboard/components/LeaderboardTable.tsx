'use client';

import React, { useState, useMemo } from 'react';
import { LeaderboardUser } from '../types/leaderboard';
import LeaderboardRow from './LeaderboardRow';
import LeaderboardControls from './LeaderboardControls';
import { Info } from 'lucide-react';

interface LeaderboardTableProps {
  users: LeaderboardUser[];
  currentUserId?: string;
}

export default function LeaderboardTable({ users, currentUserId }: LeaderboardTableProps) {
  const [activePeriodTab, setActivePeriodTab] = useState<'주간' | '월간' | '누적'>('누적');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<'수익률' | '승률' | 'MDD'>('수익률');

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

  return (
    <div className="relative flex flex-col gap-2">
      <LeaderboardControls
        activePeriodTab={activePeriodTab}
        onPeriodChange={setActivePeriodTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortOption={sortOption}
        onSortChange={setSortOption}
      />

      {/* Sticky Top My Rank Bar */}
      {currentUserData && (
        <div className="sticky top-0 z-10 mb-4 w-full rounded-xl shadow-sm">
          <LeaderboardRow user={currentUserData} isCurrentUser={true} />
        </div>
      )}

      <div className="relative z-0 mb-4 w-full rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        {/* Table Header */}
        <div className="mb-2 grid grid-cols-[80px_1fr_100px_100px_120px] items-center border-b border-zinc-100 px-4 pb-3 text-[13px] font-medium text-zinc-500">
          <div className="text-center">순위</div>
          <div className="ml-4 text-left">닉네임</div>
          <div className="group relative cursor-help text-right">
            승률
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
            수익률
            <div className="pointer-events-none absolute -top-8 right-0 z-10 rounded bg-zinc-800 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100">
              전체 기간 누적 수익률
              <div className="absolute top-full right-4 -mt-1 h-2 w-2 translate-x-1/2 rotate-45 transform bg-zinc-800"></div>
            </div>
          </div>
        </div>

        {/* Table Body */}
        <div className="mt-3 flex flex-col gap-2 pb-4">
          {processedUsers.map((user) => (
            <LeaderboardRow key={user.id} user={user} isCurrentUser={currentUserId === user.id} />
          ))}
          {processedUsers.length === 0 && (
            <div className="py-8 text-center text-zinc-400">검색 결과가 없습니다.</div>
          )}
        </div>
      </div>

      {/* Footer Notice */}
      <div className="mt-2 flex items-center justify-end gap-1.5 px-2 text-xs font-medium text-zinc-500">
        <Info className="h-3.5 w-3.5" />
        <span>수익률을 공개한 사용자만 리더보드에 이름이 올라갑니다.</span>
      </div>
    </div>
  );
}
