'use client';

import React from 'react';
import { LeaderboardUser } from '../types/leaderboard';

interface TopPodiumProps {
  topUsers: LeaderboardUser[];
  currentUserId?: string;
}

export default function TopPodium({ topUsers, currentUserId }: TopPodiumProps) {
  if (!topUsers || topUsers.length === 0) return null;

  // Ensure we have exactly up to 3 users for the podium
  const first = topUsers[0];
  const second = topUsers.length > 1 ? topUsers[1] : null;
  const third = topUsers.length > 2 ? topUsers[2] : null;

  const renderPodiumStep = (
    user: LeaderboardUser | null,
    rank: 1 | 2 | 3,
    heightClass: string,
    bgClass: string,
    delayClass: string,
  ) => {
    if (!user) {
      return (
        <div className={`flex w-1/3 max-w-[120px] flex-col items-center justify-end`}>
          <div className={`w-full ${heightClass} rounded-t-lg border-t bg-zinc-50 opacity-50`} />
        </div>
      );
    }

    const isCurrentUser = user.id === currentUserId;

    return (
      <div
        className={`flex w-1/3 max-w-[140px] flex-col items-center justify-end px-1 sm:px-2 ${delayClass} animate-in fade-in slide-in-from-bottom-4 fill-mode-both duration-700`}
      >
        {/* Info */}
        <div className="mb-3 flex flex-col items-center">
          <div className="relative mb-2">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-full border-[3px] bg-white shadow-sm sm:h-16 sm:w-16 ${isCurrentUser ? 'border-[var(--color-oatmeal-brown)]' : 'border-zinc-200'}`}
            >
              <span className="text-lg font-bold text-zinc-700">
                {(user.nickname ?? '?').substring(0, 1).toUpperCase()}
              </span>
            </div>
          </div>
          <div className="text-center">
            <div className="line-clamp-1 px-1 text-sm font-bold break-all text-zinc-800 sm:text-base">
              {user.nickname ?? '(닉네임 없음)'}
              {isCurrentUser && (
                <span className="ml-1 text-[10px] font-normal text-zinc-500 sm:text-xs">(나)</span>
              )}
            </div>
            <div
              className={`text-xs font-bold sm:text-sm ${user.returnRate > 0 ? 'text-red-500' : user.returnRate < 0 ? 'text-blue-500' : 'text-zinc-500'}`}
            >
              {user.returnRate > 0 ? '+' : ''}
              {user.returnRate.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Podium Block */}
        <div
          className={`w-full ${heightClass} ${bgClass} relative flex items-start justify-center overflow-hidden rounded-t-xl border-x border-t pt-3 shadow-inner transition-all hover:brightness-95 sm:rounded-t-2xl`}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-white/0 to-white/40" />
          <span className="text-xl font-black text-white/90 drop-shadow-sm sm:text-3xl">
            {rank}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="mb-6 flex items-end justify-center gap-1 border-b border-zinc-100 pt-8 pb-4 sm:gap-3">
      {renderPodiumStep(
        second,
        2,
        'h-24 sm:h-32',
        'bg-gradient-to-b from-gray-300 to-gray-200 border-gray-300',
        'delay-100',
      )}
      {renderPodiumStep(
        first,
        1,
        'h-32 sm:h-40',
        'bg-gradient-to-b from-amber-400 to-amber-300 border-amber-400',
        'delay-0 z-10',
      )}
      {renderPodiumStep(
        third,
        3,
        'h-20 sm:h-24',
        'bg-gradient-to-b from-orange-300 to-orange-200 border-orange-300',
        'delay-200',
      )}
    </div>
  );
}
