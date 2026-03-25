'use client';

import React from 'react';
import { LeaderboardUser } from '../types/leaderboard';
import { Trophy, Medal, ArrowUp, ArrowDown, Minus } from 'lucide-react';

interface LeaderboardRowProps {
  user: LeaderboardUser;
  isCurrentUser?: boolean;
}

export default function LeaderboardRow({ user, isCurrentUser }: LeaderboardRowProps) {
  // Use distinct styling for top 3
  const isTop3 = user.rank <= 3;
  const rankColors: Record<number, string> = {
    1: 'text-yellow-500',
    2: 'text-gray-400',
    3: 'text-amber-600',
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className={`h-6 w-6 ${rankColors[1]}`} />;
      case 2:
        return <Medal className={`h-6 w-6 ${rankColors[2]}`} />;
      case 3:
        return <Medal className={`h-6 w-6 ${rankColors[3]}`} />;
      default:
        return <span className="text-lg font-semibold text-gray-500">{rank}</span>;
    }
  };

  const renderRankChange = (change: number) => {
    if (change > 0) {
      return (
        <div className="mt-0.5 flex items-center text-xs font-medium text-red-500">
          <ArrowUp className="mr-0.5 h-3 w-3" />
          {change}
        </div>
      );
    }
    if (change < 0) {
      return (
        <div className="mt-0.5 flex items-center text-xs font-medium text-blue-500">
          <ArrowDown className="mr-0.5 h-3 w-3" />
          {Math.abs(change)}
        </div>
      );
    }
    return (
      <div className="mt-0.5 flex items-center text-xs font-medium text-gray-400">
        <Minus className="h-3 w-3" />
      </div>
    );
  };

  return (
    <div
      className={`grid grid-cols-[80px_1fr_100px_100px_120px] items-center rounded-2xl border px-4 py-3.5 transition-all duration-300 ${
        isCurrentUser
          ? 'border-amber-400 bg-amber-50/40 shadow-sm ring-1 ring-amber-400/20'
          : isTop3
            ? 'border-zinc-200 bg-white shadow-sm hover:border-amber-300 hover:shadow-md'
            : 'border-transparent bg-zinc-50/50 hover:bg-white hover:shadow-sm hover:border-zinc-200'
      } `}
    >
      <div className="flex flex-col items-center justify-center">
        {getRankIcon(user.rank)}
        {renderRankChange(user.rankChange)}
      </div>

      <div className="ml-4 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 border border-zinc-200/60 shadow-sm text-zinc-600 font-bold text-sm">
           {user.nickname.substring(0, 1).toUpperCase()}
        </div>
        <span
          className={`text-[15px] font-bold ${isCurrentUser ? 'text-amber-700' : 'text-zinc-800'}`}
        >
          {user.nickname}
          {isCurrentUser && (
            <span className="ml-2 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              나
            </span>
          )}
        </span>
      </div>

      <div className="text-right font-medium tabular-nums text-zinc-600">{user.winRate.toFixed(0)}%</div>

      <div className="text-right font-medium tabular-nums text-blue-600">-{user.mdd.toFixed(1)}%</div>

      <div className="pr-4 text-right">
        <span
          className={`text-lg font-bold tabular-nums tracking-tight ${
            user.returnRate > 0
              ? 'text-red-500'
              : user.returnRate < 0
                ? 'text-blue-500'
                : 'text-zinc-600'
          }`}
        >
          {user.returnRate > 0 ? '+' : ''}
          {user.returnRate.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}
