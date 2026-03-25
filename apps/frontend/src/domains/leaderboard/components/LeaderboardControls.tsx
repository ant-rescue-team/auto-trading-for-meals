'use client';

import React from 'react';
import { Search, ChevronDown } from 'lucide-react';

interface LeaderboardControlsProps {
  activeTradingMode: 'PAPER' | 'LIVE';
  onTradingModeChange: (mode: 'PAPER' | 'LIVE') => void;
  isDisclosurePublic: boolean;
  isDisclosureLoading: boolean;
  onDisclosureToggle: () => void;
  activePeriodTab: '주간' | '월간' | '누적';
  onPeriodChange: (tab: '주간' | '월간' | '누적') => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: '수익률' | '승률' | 'MDD';
  onSortChange: (option: '수익률' | '승률' | 'MDD') => void;
}

export default function LeaderboardControls({
  activeTradingMode,
  onTradingModeChange,
  isDisclosurePublic,
  isDisclosureLoading,
  onDisclosureToggle,
  activePeriodTab,
  onPeriodChange,
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
}: LeaderboardControlsProps) {
  const modeTabs: Array<{ value: 'PAPER' | 'LIVE'; label: string }> = [
    { value: 'PAPER', label: '모의투자' },
    { value: 'LIVE', label: '실전투자' },
  ];
  const tabs: Array<'주간' | '월간' | '누적'> = ['주간', '월간', '누적'];

  return (
    <div className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-center bg-white p-3 sm:p-4 rounded-2xl shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-zinc-100">
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-xl bg-zinc-100/80 p-1 border border-zinc-200/50">
          {modeTabs.map((mode) => (
            <button
              key={mode.value}
              onClick={() => onTradingModeChange(mode.value)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-all duration-200 ${
                activeTradingMode === mode.value
                  ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-black/5'
                  : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200/50'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <div className="flex items-center rounded-xl bg-zinc-100/80 p-1 border border-zinc-200/50">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => onPeriodChange(tab)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-all duration-200 ${
                activePeriodTab === tab
                  ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-black/5'
                  : 'text-zinc-500 hover:text-zinc-700 hover:bg-zinc-200/50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onDisclosureToggle}
          disabled={isDisclosureLoading}
          className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-bold transition-all duration-200 ${
            isDisclosurePublic
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm hover:bg-emerald-100'
              : 'border-zinc-200 bg-zinc-50 text-zinc-600 shadow-sm hover:bg-zinc-100'
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {isDisclosureLoading ? '저장 중...' : isDisclosurePublic ? '리더보드 공개 ON' : '리더보드 공개 OFF'}
        </button>

        {/* Search */}
        <div className="relative group">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
            <Search className="h-4 w-4 text-zinc-400 group-focus-within:text-amber-600 transition-colors" />
          </div>
          <input
            type="text"
            placeholder="사용자 검색..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full sm:w-64 rounded-xl border border-zinc-200 bg-white py-2 pr-4 pl-10 text-sm outline-none transition-all focus:border-amber-400 focus:ring-4 focus:ring-amber-400/10 placeholder:text-zinc-400"
          />
        </div>

        {/* Sort Select */}
        <div className="relative group w-full sm:w-auto">
          <select
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value as '수익률' | '승률' | 'MDD')}
            className="w-full sm:w-auto appearance-none rounded-xl border border-zinc-200 bg-white py-2 pr-10 pl-4 text-sm font-semibold text-zinc-700 outline-none transition-all focus:border-amber-400 focus:ring-4 focus:ring-amber-400/10 hover:border-zinc-300"
          >
            <option value="수익률">수익률</option>
            <option value="승률">승률</option>
            <option value="MDD">MDD</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5">
            <ChevronDown className="h-4 w-4 text-zinc-400 group-focus-within:text-amber-600 transition-colors" />
          </div>
        </div>
      </div>
    </div>
  );
}
