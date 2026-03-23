'use client';

import React from 'react';
import {
  Bookmark,
  Layers,
  Lightbulb,
  ArrowLeftRight,
  BarChart3,
  CandlestickChart,
  PieChart,
} from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';
import { glossaryTerms } from '../mock/glossaryData';
import type { GlossaryCategory } from '../types/glossary';

const CATEGORIES: {
  name: GlossaryCategory;
  icon: React.ReactNode;
}[] = [
  {
    name: '전체',
    icon: <Layers size={18} />,
  },
  {
    name: '기본 개념',
    icon: <Lightbulb size={18} />,
  },
  {
    name: '거래',
    icon: <ArrowLeftRight size={18} />,
  },
  {
    name: '분석',
    icon: <BarChart3 size={18} />,
  },
  {
    name: '캔들 패턴',
    icon: <CandlestickChart size={18} />,
  },
  {
    name: '포트폴리오',
    icon: <PieChart size={18} />,
  },
];

const GlossarySidebar = () => {
  const { selectedCategory, setCategory, bookmarkedIds } = useGlossaryStore();

  const getCategoryCount = (category: GlossaryCategory) => {
    if (category === '전체') return glossaryTerms.length;
    return glossaryTerms.filter((t) => t.category === category).length;
  };

  return (
    <aside className="flex w-[220px] flex-shrink-0 flex-col border-r border-[#e8e0c8] bg-white">
      {/* Header */}
      <div className="border-b border-[#e8e0c8] px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-oatmeal-green)]">
            <Layers size={18} className="text-[var(--color-oatmeal-brown)]" />
          </div>
          <div>
            <h1 className="text-base font-bold text-zinc-800">투자 용어집</h1>
            <p className="text-xs text-zinc-400">필수 투자 용어 {glossaryTerms.length}개 수록</p>
          </div>
        </div>
      </div>

      {/* Category Label */}
      <div className="flex items-center gap-2 px-5 pt-5 pb-2">
        <Layers size={14} className="text-zinc-400" />
        <span className="text-xs font-semibold tracking-wide text-zinc-400">카테고리 목차</span>
      </div>

      {/* Bookmark Category */}
      <div className="px-3">
        <button
          onClick={() => setCategory('전체')}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all ${
            selectedCategory === '전체' && bookmarkedIds.size > 0 ? '' : 'group'
          }`}
        >
          <Bookmark
            size={18}
            className={`flex-shrink-0 ${
              bookmarkedIds.size > 0
                ? 'fill-[var(--color-oatmeal-brown)] text-[var(--color-oatmeal-brown)]'
                : 'text-zinc-400'
            }`}
          />
          <span
            className={`font-medium ${bookmarkedIds.size > 0 ? 'text-[var(--color-oatmeal-brown)]' : 'text-zinc-500'}`}
          >
            북마크
          </span>
          {bookmarkedIds.size > 0 && (
            <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--color-oatmeal-brown)] px-1.5 text-xs font-semibold text-white">
              {bookmarkedIds.size}
            </span>
          )}
        </button>
      </div>

      {/* Categories */}
      <nav className="flex flex-1 flex-col gap-0.5 px-3 pt-1">
        {CATEGORIES.map(({ name, icon }) => {
          const isActive = selectedCategory === name;
          const count = name === '전체' ? glossaryTerms.length : getCategoryCount(name);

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
              <span>{name}</span>
              <span
                className={`ml-auto text-xs ${isActive ? 'text-[var(--color-oatmeal-brown)]' : 'text-zinc-400'}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
};

export default GlossarySidebar;
