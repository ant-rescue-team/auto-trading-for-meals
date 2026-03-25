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
    delayClass: string
  ) => {
    if (!user) {
      return (
        <div className={`flex flex-col items-center justify-end w-1/3 max-w-[120px]`}>
           <div className={`w-full ${heightClass} bg-zinc-50 border-t rounded-t-lg opacity-50`} />
        </div>
      );
    }

    const isCurrentUser = user.id === currentUserId;

    return (
      <div className={`flex flex-col items-center justify-end w-1/3 max-w-[140px] px-1 sm:px-2 animate-in slide-in-from-bottom-8 fade-in duration-700 ${delayClass}`}>
        {/* Info */}
        <div className="flex flex-col items-center mb-3">
          <div className="text-center">
            <div className="text-sm sm:text-base font-bold text-zinc-800 line-clamp-1 break-all px-1">
              {user.nickname}
              {isCurrentUser && <span className="ml-1 text-[10px] sm:text-xs text-zinc-500 font-normal">(나)</span>}
            </div>
            <div className={`text-xs sm:text-sm font-bold ${user.returnRate > 0 ? 'text-red-500' : user.returnRate < 0 ? 'text-blue-500' : 'text-zinc-500'}`}>
              {user.returnRate > 0 ? '+' : ''}{user.returnRate.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Podium Block */}
        <div className={`w-full ${heightClass} ${bgClass} rounded-t-xl sm:rounded-t-2xl shadow-inner border-x border-t flex items-start justify-center pt-3 relative overflow-hidden transition-all hover:brightness-95`}>
          <div className="absolute inset-0 bg-gradient-to-t from-white/0 to-white/40" />
          <span className="text-xl sm:text-3xl font-black text-white/90 drop-shadow-sm">{rank}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex items-end justify-center pt-8 pb-4 mb-6 border-b border-zinc-100 gap-1 sm:gap-3">
      {renderPodiumStep(
        second,
        2,
        'h-24 sm:h-32',
        'bg-gradient-to-b from-gray-300 to-gray-200 border-gray-300',
        'delay-100'
      )}
      {renderPodiumStep(
        first,
        1,
        'h-32 sm:h-40',
        'bg-gradient-to-b from-amber-400 to-amber-300 border-amber-400',
        'delay-0 z-10'
      )}
      {renderPodiumStep(
        third,
        3,
        'h-20 sm:h-24',
        'bg-gradient-to-b from-orange-300 to-orange-200 border-orange-300',
        'delay-200'
      )}
    </div>
  );
}
