'use client';

import React, { useMemo } from 'react';
import { ChevronRight, Bookmark, BookOpen, Lightbulb, Tag } from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';
import { glossaryTerms } from '../mock/glossaryData';

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  '기본 개념': { bg: 'bg-emerald-100', text: 'text-emerald-700' },
  거래: { bg: 'bg-amber-100', text: 'text-amber-700' },
  분석: { bg: 'bg-blue-100', text: 'text-blue-700' },
  '캔들 패턴': { bg: 'bg-orange-100', text: 'text-orange-700' },
  포트폴리오: { bg: 'bg-teal-100', text: 'text-teal-700' },
};

const GlossaryDetailPanel = () => {
  const { selectedTermId, selectTerm, bookmarkedIds, toggleBookmark } = useGlossaryStore();

  const term = useMemo(() => glossaryTerms.find((t) => t.id === selectedTermId), [selectedTermId]);

  const relatedTerms = useMemo(() => {
    if (!term) return [];
    return term.relatedTermIds.map((id) => glossaryTerms.find((t) => t.id === id)).filter(Boolean);
  }, [term]);

  if (!term) return null;

  const isBookmarked = bookmarkedIds.has(term.id);
  const categoryColor = CATEGORY_COLORS[term.category] || {
    bg: 'bg-zinc-100',
    text: 'text-zinc-700',
  };

  return (
    <aside className="flex w-[320px] flex-shrink-0 flex-col border-l border-[#e8e0c8] bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#e8e0c8] px-5 py-4">
        <span className="text-sm font-semibold text-zinc-700">용어 상세</span>
        <button
          onClick={() => selectTerm(null)}
          className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5">
        {/* Term name + Category + Bookmark */}
        <div className="mb-5">
          <div className="mb-2 flex items-start justify-between">
            <h2 className="text-lg font-bold text-zinc-800">
              {term.nameKo}{' '}
              <span className="text-base font-normal text-zinc-400">({term.nameEn})</span>
            </h2>
            <button
              onClick={() => toggleBookmark(term.id)}
              className="flex-shrink-0 rounded-md p-1 transition-colors hover:bg-zinc-100"
              aria-label={isBookmarked ? '북마크 해제' : '북마크 추가'}
            >
              <Bookmark
                size={18}
                className={
                  isBookmarked
                    ? 'fill-[var(--color-oatmeal-brown)] text-[var(--color-oatmeal-brown)]'
                    : 'text-zinc-300 hover:text-zinc-400'
                }
              />
            </button>
          </div>
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${categoryColor.bg} ${categoryColor.text}`}
          >
            {term.category}
          </span>
        </div>

        {/* Definition */}
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <BookOpen size={14} className="text-zinc-400" />
            <span className="text-sm font-semibold text-zinc-600">정의</span>
          </div>
          <p className="text-sm leading-relaxed text-zinc-600">{term.definition}</p>
        </div>

        {/* Example */}
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <Lightbulb size={14} className="text-zinc-400" />
            <span className="text-sm font-semibold text-zinc-600">실제 사용 예시</span>
          </div>
          <div className="rounded-lg bg-[var(--color-oatmeal-green)]/20 p-3.5">
            <p className="text-sm leading-relaxed text-zinc-600">{term.example}</p>
          </div>
        </div>

        {/* Related Terms */}
        {relatedTerms.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Tag size={14} className="text-zinc-400" />
              <span className="text-sm font-semibold text-zinc-600">관련 용어</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {relatedTerms.map(
                (related) =>
                  related && (
                    <button
                      key={related.id}
                      onClick={() => selectTerm(related.id)}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-[var(--color-oatmeal-green-dark)] hover:bg-[var(--color-oatmeal-green)]/20 hover:text-[var(--color-oatmeal-brown)]"
                    >
                      {related.nameKo}
                    </button>
                  ),
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default GlossaryDetailPanel;
