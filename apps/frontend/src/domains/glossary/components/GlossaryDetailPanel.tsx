'use client';

import React, { useMemo } from 'react';
import {
  ChevronRight,
  Bookmark,
  BookOpen,
  Lightbulb,
  Tag,
  AlertTriangle,
  HelpCircle,
  Wheat,
} from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';
import { glossaryTerms, guideTerms } from '../mock/glossaryData';
import type { GlossaryLevel } from '../types/glossary';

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

const allTerms = [...glossaryTerms, ...guideTerms];

const GlossaryDetailPanel = () => {
  const { selectedTermId, selectTerm, bookmarkedIds, toggleBookmark } = useGlossaryStore();

  const term = useMemo(() => allTerms.find((t) => t.id === selectedTermId), [selectedTermId]);

  if (!term) return null;

  const isBookmarked = bookmarkedIds.has(term.id);
  const levelBadge = LEVEL_BADGE[term.level];
  const categoryColor = CATEGORY_COLORS[term.category] || {
    bg: 'bg-zinc-100',
    text: 'text-zinc-700',
  };

  // 관련 용어를 이름으로 매칭 (term_ko 기반)
  const handleRelatedTermClick = (termName: string) => {
    const found = allTerms.find((t) => t.term_ko === termName);
    if (found) selectTerm(found.id);
  };

  return (
    <aside className="flex w-[360px] flex-shrink-0 flex-col border-l border-[#e8e0c8] bg-white">
      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b border-[#e8e0c8] px-5">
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
        {/* Term name + Badges + Bookmark */}
        <div className="mb-5">
          <div className="mb-2 flex items-start justify-between">
            <h2 className="text-lg font-bold text-zinc-800">
              {term.term_ko}{' '}
              <span className="text-base font-normal text-zinc-400">({term.term_en})</span>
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

        {/* 쉬운 설명 */}
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <BookOpen size={14} className="text-zinc-400" />
            <span className="text-sm font-semibold text-zinc-600">쉬운 설명</span>
          </div>
          <p className="text-sm leading-relaxed text-zinc-600">{term.easy_explanation}</p>
        </div>

        {/* 상세 정의 */}
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <BookOpen size={14} className="text-zinc-400" />
            <span className="text-sm font-semibold text-zinc-600">상세 정의</span>
          </div>
          <p className="rounded-lg bg-zinc-50 p-3.5 text-sm leading-relaxed text-zinc-600">
            {term.detailed_definition}
          </p>
        </div>

        {/* 왜 중요한가요? */}
        {term.why_it_matters.length > 0 && (
          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <HelpCircle size={14} className="text-zinc-400" />
              <span className="text-sm font-semibold text-zinc-600">왜 중요한가요?</span>
            </div>
            <ul className="space-y-1.5 pl-1">
              {term.why_it_matters.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-zinc-600">
                  <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[var(--color-oatmeal-brown)]" />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 실전 예시 */}
        {term.examples.length > 0 && (
          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <Lightbulb size={14} className="text-zinc-400" />
              <span className="text-sm font-semibold text-zinc-600">실전 예시</span>
            </div>
            <div className="space-y-2">
              {term.examples.map((ex, i) => (
                <div key={i} className="rounded-lg bg-[var(--color-oatmeal-green)]/20 p-3.5">
                  <p className="mb-1 text-sm font-medium text-zinc-700">{ex.situation}</p>
                  <p className="text-sm leading-relaxed text-zinc-500">{ex.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 수식/로직 */}
        {term.formula_or_logic && (
          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-semibold text-zinc-600">📐 수식</span>
            </div>
            <div className="rounded-lg bg-zinc-800 p-3.5">
              <code className="font-mono text-sm text-emerald-400">
                {term.formula_or_logic.expression}
              </code>
            </div>
          </div>
        )}

        {/* 오트밀에서는? */}
        {term.oatmeal_context && (
          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <Wheat size={14} className="text-[var(--color-oatmeal-brown)]" />
              <span className="text-sm font-semibold text-zinc-600">오트밀에서는?</span>
            </div>
            <div className="rounded-lg border border-[var(--color-oatmeal-green-dark)]/30 bg-[var(--color-oatmeal-green)]/10 p-3.5">
              <p className="text-sm leading-relaxed text-[var(--color-oatmeal-brown)]">
                {term.oatmeal_context}
              </p>
            </div>
          </div>
        )}

        {/* 주의사항 */}
        {term.cautions.length > 0 && (
          <div className="mb-5">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle size={14} className="text-amber-500" />
              <span className="text-sm font-semibold text-zinc-600">주의사항</span>
            </div>
            <ul className="space-y-1.5 pl-1">
              {term.cautions.map((caution, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-zinc-500">
                  <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-amber-400" />
                  <span className="leading-relaxed">{caution}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 관련 용어 */}
        {term.related_terms.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Tag size={14} className="text-zinc-400" />
              <span className="text-sm font-semibold text-zinc-600">관련 용어</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {term.related_terms.map((relatedName) => {
                const exists = allTerms.some((t) => t.term_ko === relatedName);
                return (
                  <button
                    key={relatedName}
                    onClick={() => handleRelatedTermClick(relatedName)}
                    disabled={!exists}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      exists
                        ? 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-[var(--color-oatmeal-green-dark)] hover:bg-[var(--color-oatmeal-green)]/20 hover:text-[var(--color-oatmeal-brown)]'
                        : 'cursor-default border-zinc-100 bg-zinc-50 text-zinc-400'
                    }`}
                  >
                    {relatedName}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default GlossaryDetailPanel;
