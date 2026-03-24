'use client';

import React, { useState, useEffect } from 'react';
import {
  Layers,
  Bookmark,
  BookOpen,
  TrendingUp,
  BarChart3,
  DollarSign,
  CandlestickChart,
  Shield,
  Cpu,
} from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';
import { glossaryTerms, totalTermCount, guideTermCount } from '../mock/glossaryData';
import type { GlossaryCategory, GlossaryLevel } from '../types/glossary';

const LEVEL_CHIPS: { level: GlossaryLevel | 'all'; label: string }[] = [
  { level: 'all', label: '전체' },
  { level: 'beginner', label: '초급' },
  { level: 'intermediate', label: '중급' },
  { level: 'advanced', label: '고급' },
];

const CATEGORIES: { name: GlossaryCategory; icon: React.ReactNode }[] = [
  { name: '전체', icon: <Layers size={16} /> },
  { name: '기초 및 시장', icon: <TrendingUp size={16} /> },
  { name: '주문 및 매매', icon: <BarChart3 size={16} /> },
  { name: '재무 및 가치 지표', icon: <DollarSign size={16} /> },
  { name: '차트 및 기술적 지표', icon: <CandlestickChart size={16} /> },
  { name: '포트폴리오 및 리스크 관리', icon: <Shield size={16} /> },
  { name: '전략 및 매매 로직', icon: <Cpu size={16} /> },
];

// 사이드바에 표시할 짧은 이름
const CATEGORY_SHORT_NAMES: Record<string, string> = {
  전체: '전체',
  '기초 및 시장': '시장 기초',
  '주문 및 매매': '매매',
  '재무 및 가치 지표': '가치 지표',
  '차트 및 기술적 지표': '기술적 지표',
  '포트폴리오 및 리스크 관리': '리스크 관리',
  '전략 및 매매 로직': '전략',
};

const GlossarySidebar = () => {
  const {
    selectedCategory,
    setCategory,
    bookmarkedIds,
    showBookmarksOnly,
    setShowBookmarksOnly,
    showGuideOnly,
    setShowGuideOnly,
    selectedLevels,
    toggleLevel,
  } = useGlossaryStore();

  const [showToast, setShowToast] = useState(false);

  const isAllLevels = selectedLevels.size === 0;

  // 이스터에그: 3개 다 선택하면 토스트
  useEffect(() => {
    if (
      selectedLevels.size === 3 &&
      selectedLevels.has('beginner') &&
      selectedLevels.has('intermediate') &&
      selectedLevels.has('advanced')
    ) {
      // Async state update to avoid cascading render warning
      const toastTimer = setTimeout(() => setShowToast(true), 0);
      const hideTimer = setTimeout(() => setShowToast(false), 3000);
      return () => {
        clearTimeout(toastTimer);
        clearTimeout(hideTimer);
      };
    }
  }, [selectedLevels]);

  // 현재 선택된 레벨에 맞는 용어들
  const filteredByLevel = isAllLevels
    ? glossaryTerms
    : glossaryTerms.filter((t) => selectedLevels.has(t.level));

  const getCategoryCount = (category: GlossaryCategory) => {
    if (category === '전체') return filteredByLevel.length;
    return filteredByLevel.filter((t) => t.category === category).length;
  };

  return (
    <aside className="relative flex w-[220px] flex-shrink-0 flex-col border-r border-[#e8e0c8] bg-white">
      {/* Header — h-14 to align with AppHeader */}
      <div className="flex h-14 items-center border-b border-[#e8e0c8] px-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-oatmeal-green)]">
            <Layers size={16} className="text-[var(--color-oatmeal-brown)]" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-zinc-800">투자 용어집</h1>
            <p className="text-[10px] text-zinc-400">{totalTermCount}개 용어 수록</p>
          </div>
        </div>
      </div>

      {/* Level Filter Chips */}
      <div className="border-b border-[#e8e0c8] px-3 py-2.5">
        <div className="flex gap-1">
          {LEVEL_CHIPS.map(({ level, label }) => {
            const isActive =
              level === 'all' ? isAllLevels : selectedLevels.has(level as GlossaryLevel);

            return (
              <button
                key={level}
                onClick={() => {
                  if (level === 'all') {
                    if (!isAllLevels) {
                      selectedLevels.forEach((l) => toggleLevel(l));
                    }
                  } else {
                    toggleLevel(level as GlossaryLevel);
                  }
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                  isActive
                    ? level === 'all'
                      ? 'border-[var(--color-oatmeal-brown)] bg-[var(--color-oatmeal-brown)] text-white'
                      : level === 'beginner'
                        ? 'border-emerald-400 bg-emerald-500 text-white'
                        : level === 'intermediate'
                          ? 'border-amber-400 bg-amber-500 text-white'
                          : 'border-rose-400 bg-rose-500 text-white'
                    : 'border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Label */}
      <div className="flex items-center gap-2 px-5 pt-4 pb-2">
        <Layers size={14} className="text-zinc-400" />
        <span className="text-xs font-semibold tracking-wide text-zinc-400">카테고리 목차</span>
      </div>

      {/* Bookmark */}
      <div className="px-3">
        <button
          onClick={() => setShowBookmarksOnly(!showBookmarksOnly)}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all ${
            showBookmarksOnly
              ? 'bg-[var(--color-oatmeal-green)]/30 font-semibold text-[var(--color-oatmeal-brown)]'
              : 'font-medium text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700'
          }`}
        >
          <Bookmark
            size={18}
            className={`flex-shrink-0 ${
              showBookmarksOnly || bookmarkedIds.size > 0
                ? 'fill-[var(--color-oatmeal-brown)] text-[var(--color-oatmeal-brown)]'
                : 'text-zinc-400'
            }`}
          />
          <span>북마크</span>
          {bookmarkedIds.size > 0 && (
            <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--color-oatmeal-brown)] px-1.5 text-xs font-semibold text-white">
              {bookmarkedIds.size}
            </span>
          )}
        </button>
      </div>

      {/* Guide (필수 용어) */}
      <div className="px-3">
        <button
          onClick={() => setShowGuideOnly(!showGuideOnly)}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all ${
            showGuideOnly
              ? 'bg-blue-50 font-semibold text-blue-700'
              : 'font-medium text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700'
          }`}
        >
          <BookOpen
            size={18}
            className={`flex-shrink-0 ${showGuideOnly ? 'text-blue-600' : 'text-zinc-400'}`}
          />
          <span>필수 용어</span>
          <span className={`ml-auto text-xs ${showGuideOnly ? 'text-blue-600' : 'text-zinc-400'}`}>
            {guideTermCount}
          </span>
        </button>
      </div>

      {/* Divider */}
      <div className="mx-5 my-1 border-t border-zinc-100" />

      {/* Categories */}
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pt-1 pb-3">
        {CATEGORIES.map(({ name, icon }) => {
          const isActive = selectedCategory === name && !showBookmarksOnly && !showGuideOnly;
          const count = getCategoryCount(name);

          return (
            <button
              key={name}
              onClick={() => setCategory(name)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all ${
                isActive
                  ? 'bg-[var(--color-oatmeal-green)]/30 font-semibold text-[var(--color-oatmeal-brown)]'
                  : 'font-medium text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700'
              }`}
            >
              <span
                className={`flex-shrink-0 ${isActive ? 'text-[var(--color-oatmeal-brown)]' : 'text-zinc-400'}`}
              >
                {icon}
              </span>
              <span className="truncate text-left">{CATEGORY_SHORT_NAMES[name] || name}</span>
              <span
                className={`ml-auto flex-shrink-0 text-xs ${isActive ? 'text-[var(--color-oatmeal-brown)]' : 'text-zinc-400'}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Easter Egg Toast */}
      {showToast && (
        <div
          className="absolute right-0 bottom-4 left-0 flex justify-center px-3 transition-all duration-500"
          style={{ animation: 'toastFade 3s ease-in-out forwards' }}
        >
          <div className="rounded-xl bg-zinc-800 px-4 py-2.5 text-center text-xs font-medium text-white shadow-lg">
            전체를 선택하시는 좋은 방법이있어요🫠
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes toastFade {
          0% {
            opacity: 0;
            transform: translateY(8px);
          }
          15% {
            opacity: 1;
            transform: translateY(0);
          }
          75% {
            opacity: 1;
            transform: translateY(0);
          }
          100% {
            opacity: 0;
            transform: translateY(-8px);
          }
        }
      `}</style>
    </aside>
  );
};

export default GlossarySidebar;
