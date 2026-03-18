'use client';

import React from 'react';
import { LeaderboardStats } from '../types/leaderboard';
import { Trophy, Users, ShieldCheck } from 'lucide-react';

interface LeaderboardHeaderProps {
  stats: LeaderboardStats;
}

export default function LeaderboardHeader({ stats }: LeaderboardHeaderProps) {
  return (
    <div className="mb-4 flex items-end justify-between border-b border-zinc-200 pb-4">
      <div className="flex items-center gap-4">
        <div className="flex flex-col justify-center">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <h1 className="flex items-center gap-2 text-[28px] font-bold tracking-tight text-zinc-900">
              <Trophy className="h-7 w-7 text-[#9a9486]" strokeWidth={2.5} />
              리더보드
            </h1>
            <div className="flex gap-2 text-[13px] font-medium">
              <div className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-600">
                <Users className="h-3.5 w-3.5" />
                <span>참여자 {stats.participantsCount.toLocaleString()}명</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>수익 공개율 {stats.disclosureRate}%</span>
              </div>
            </div>
          </div>
          <p className="mt-1 text-sm font-medium text-zinc-500">
            당신의 전략은 몇 위인가요? 실력을 증명해 보세요
          </p>
        </div>
      </div>
    </div>
  );
}
