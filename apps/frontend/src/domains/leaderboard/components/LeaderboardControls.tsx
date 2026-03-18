'use client';

import React from 'react';
import { Search, ChevronDown } from 'lucide-react';

interface LeaderboardControlsProps {
  activePeriodTab: '주간' | '월간' | '누적';
  onPeriodChange: (tab: '주간' | '월간' | '누적') => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: '수익률' | '승률' | 'MDD';
  onSortChange: (option: '수익률' | '승률' | 'MDD') => void;
}

export default function LeaderboardControls({
  activePeriodTab,
  onPeriodChange,
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
}: LeaderboardControlsProps) {
  const tabs: Array<'주간' | '월간' | '누적'> = ['주간', '월간', '누적'];

  return (
    <div className="mb-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      {/* Tabs */}
      <div className="flex w-fit rounded-lg bg-zinc-100 p-1">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => onPeriodChange(tab)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-all ${
              activePeriodTab === tab
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-700'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-zinc-400" />
          </div>
          <input
            type="text"
            placeholder="사용자 검색..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="focus:ring-oatmeal-brown focus:border-oatmeal-brown w-48 rounded-lg border border-zinc-200 bg-white py-2 pr-4 pl-9 text-sm transition-all focus:ring-1 focus:outline-none sm:w-64"
          />
        </div>

        {/* Sort Select */}
        <div className="relative">
          <select
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value as '수익률' | '승률' | 'MDD')}
            className="focus:ring-oatmeal-brown focus:border-oatmeal-brown appearance-none rounded-lg border border-zinc-200 bg-white py-2 pr-10 pl-4 text-sm font-medium text-zinc-700 transition-all focus:ring-1 focus:outline-none"
          >
            <option value="수익률">수익률</option>
            <option value="승률">승률</option>
            <option value="MDD">MDD</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
            <ChevronDown className="h-4 w-4 text-zinc-400" />
          </div>
        </div>
      </div>
    </div>
  );
}
