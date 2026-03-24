'use client';

import React from 'react';
import { Bookmark } from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';
import type { GlossaryTerm, GlossaryLevel } from '../types/glossary';

const LEVEL_BADGE: Record<GlossaryLevel, { label: string; className: string }> = {
  beginner: { label: '초급', className: 'bg-emerald-100 text-emerald-700' },
  intermediate: { label: '중급', className: 'bg-amber-100 text-amber-700' },
  advanced: { label: '고급', className: 'bg-rose-100 text-rose-700' },
  guide: { label: '가이드', className: 'bg-blue-100 text-blue-700' },
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  '기초 및 시장': { bg: 'bg-sky-100', text: 'text-sky-700' },
  '주문 및 매매': { bg: 'bg-amber-100', text: 'text-amber-700' },
  '재무 및 가치 지표': { bg: 'bg-violet-100', text: 'text-violet-700' },
  '차트 및 기술적 지표': { bg: 'bg-orange-100', text: 'text-orange-700' },
  '포트폴리오 및 리스크 관리': { bg: 'bg-teal-100', text: 'text-teal-700' },
  '전략 및 매매 로직': { bg: 'bg-indigo-100', text: 'text-indigo-700' },
};

interface GlossaryCardProps {
  term: GlossaryTerm;
}

const GlossaryCard = ({ term }: GlossaryCardProps) => {
  const { bookmarkedIds, toggleBookmark, selectedTermId, selectTerm } = useGlossaryStore();

  const isBookmarked = bookmarkedIds.has(term.id);
  const isSelected = selectedTermId === term.id;
  const levelBadge = LEVEL_BADGE[term.level];
  const categoryColor = CATEGORY_COLORS[term.category] || {
    bg: 'bg-zinc-100',
    text: 'text-zinc-700',
  };

  return (
    <div
      onClick={() => selectTerm(isSelected ? null : term.id)}
      className={`group relative flex w-full cursor-pointer flex-col items-start rounded-xl border p-5 text-left transition-all duration-200 ${
        isSelected
          ? 'border-[var(--color-oatmeal-green-dark)] bg-[var(--color-oatmeal-green)]/15 shadow-sm'
          : 'border-zinc-200 bg-white hover:border-[var(--color-oatmeal-green-dark)]/50 hover:shadow-sm'
      }`}
    >
      {/* Selected indicator */}
      {isSelected && (
        <div className="absolute top-0 bottom-0 left-0 w-1 rounded-l-xl bg-[var(--color-oatmeal-brown)]" />
      )}

      {/* Header */}
      <div className="mb-2 flex w-full items-start justify-between">
        <div className="flex flex-col gap-1.5">
          <h3 className="text-base font-bold text-zinc-800">
            {term.term_ko} <span className="font-normal text-zinc-500">({term.term_en})</span>
          </h3>
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${levelBadge.className}`}
            >
              {levelBadge.label}
            </span>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${categoryColor.bg} ${categoryColor.text}`}
            >
              {term.category}
            </span>
          </div>
        </div>

        {/* Bookmark */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleBookmark(term.id);
          }}
          className="flex-shrink-0 rounded-md p-1 transition-colors hover:bg-zinc-100"
          aria-label={isBookmarked ? '북마크 해제' : '북마크 추가'}
        >
          <Bookmark
            size={18}
            className={
              isBookmarked
                ? 'fill-[var(--color-oatmeal-brown)] text-[var(--color-oatmeal-brown)]'
                : 'text-zinc-300 group-hover:text-zinc-400'
            }
          />
        </button>
      </div>

      {/* Description */}
      <p className="line-clamp-2 text-sm leading-relaxed text-zinc-500">{term.short_definition}</p>
    </div>
  );
};

export default GlossaryCard;
