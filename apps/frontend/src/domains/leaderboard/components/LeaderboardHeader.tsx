'use client';

import React from 'react';
import { LeaderboardStats } from '../types/leaderboard';
import { Trophy, Users, ShieldCheck, TrendingUp } from 'lucide-react';

interface LeaderboardHeaderProps {
  stats: LeaderboardStats;
  tradingModeLabel: string;
}

export default function LeaderboardHeader({ stats, tradingModeLabel }: LeaderboardHeaderProps) {
  const disclosureRateText = Number(stats.disclosureRate ?? 0).toFixed(1);
  const asOfDateText = stats.asOfDate ? `${stats.asOfDate} 기준` : '최근 집계 기준';

  return (
    <div className="mb-6 rounded-2xl bg-white p-6 sm:p-8 shadow-sm border border-zinc-100 relative overflow-hidden">
      {/* Decorative gradient blob */}
      <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-orange-50/50 blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-amber-50/50 blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 p-2.5 shadow-sm">
              <Trophy className="h-7 w-7 text-amber-600" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 drop-shadow-sm">
                명예의 전당
              </h1>
              <p className="mt-1 text-[15px] font-medium text-zinc-500">
                가장 뛰어난 전략가를 확인하세요.
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <div className="flex items-center gap-1.5 rounded-full bg-zinc-100/80 px-3 py-1.5 text-[13px] font-semibold text-zinc-700 backdrop-blur-sm border border-zinc-200">
              <Users className="h-4 w-4 text-zinc-500" />
              <span>
                {tradingModeLabel} 참여자 <span className="text-zinc-900">{stats.participantsCount.toLocaleString()}</span>명
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-emerald-50/80 px-3 py-1.5 text-[13px] font-semibold text-emerald-700 backdrop-blur-sm border border-emerald-100">
              <ShieldCheck className="h-4 w-4" />
              <span>
                수익 공개율 <span className="text-emerald-800">{disclosureRateText}%</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-blue-50/80 px-3 py-1.5 text-[13px] font-semibold text-blue-700 backdrop-blur-sm border border-blue-100">
              <TrendingUp className="h-4 w-4" />
              <span>{asOfDateText}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
