'use client';

import React from 'react';
import { Bookmark } from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';
import type { GlossaryTerm } from '../types/glossary';

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  '기본 개념': { bg: 'bg-emerald-100', text: 'text-emerald-700' },
  거래: { bg: 'bg-amber-100', text: 'text-amber-700' },
  분석: { bg: 'bg-blue-100', text: 'text-blue-700' },
  '캔들 패턴': { bg: 'bg-orange-100', text: 'text-orange-700' },
  포트폴리오: { bg: 'bg-teal-100', text: 'text-teal-700' },
};

interface GlossaryCardProps {
  term: GlossaryTerm;
}

const GlossaryCard = ({ term }: GlossaryCardProps) => {
  const { bookmarkedIds, toggleBookmark, selectedTermId, selectTerm } = useGlossaryStore();

  const isBookmarked = bookmarkedIds.has(term.id);
  const isSelected = selectedTermId === term.id;
  const categoryColor = CATEGORY_COLORS[term.category] || {
    bg: 'bg-zinc-100',
    text: 'text-zinc-700',
  };

  return (
    <button
      onClick={() => selectTerm(isSelected ? null : term.id)}
      className={`group relative flex w-full flex-col items-start rounded-xl border p-5 text-left transition-all duration-200 ${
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
            {term.nameKo} <span className="font-normal text-zinc-500">({term.nameEn})</span>
          </h3>
          <span
            className={`inline-flex w-fit items-center rounded-md px-2 py-0.5 text-xs font-medium ${categoryColor.bg} ${categoryColor.text}`}
          >
            {term.category}
          </span>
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
      <p className="line-clamp-2 text-sm leading-relaxed text-zinc-500">{term.description}</p>
    </button>
  );
};

export default GlossaryCard;
