'use client';

import React, { useMemo, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  X,
  Maximize2,
  Minimize2,
  Bookmark,
  BookOpen,
  Lightbulb,
  Tag,
  AlertTriangle,
  HelpCircle,
  Wheat,
} from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';
import type { GlossaryLevel, GlossaryTerm } from '../types/glossary';

const LinkedText = ({
  text,
  allTerms,
  selectTerm,
  currentTermId,
  onHover,
  onLeave,
}: {
  text: string;
  allTerms: GlossaryTerm[];
  selectTerm: (id: string | null) => void;
  currentTermId: string;
  onHover?: (term: GlossaryTerm, e: React.MouseEvent) => void;
  onLeave?: () => void;
}) => {
  const parts = React.useMemo(() => {
    if (!text) return null;

    // Sort terms by length descending to match longest phrases first
    const sortedTerms = [...allTerms]
      .filter((t) => t.id !== currentTermId)
      .sort((a, b) => b.term_ko.length - a.term_ko.length);

    const termNames = sortedTerms.map((t) => t.term_ko.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (termNames.length === 0) return <>{text}</>;

    const regex = new RegExp(`(${termNames.join('|')})`, 'g');
    const splitText = text.split(regex);

    return (
      <React.Fragment>
        {splitText.map((part, index) => {
          if (index % 2 === 1) {
            const matchedTerm = sortedTerms.find((t) => t.term_ko === part);
            if (matchedTerm) {
              return (
                <button
                  key={`${index}-${part}`}
                  onClick={() => {
                    if (onLeave) onLeave();
                    selectTerm(matchedTerm.id);
                  }}
                  onMouseEnter={(e) => onHover && onHover(matchedTerm, e)}
                  onMouseLeave={onLeave}
                  className="inline-block font-semibold text-[var(--color-oatmeal-brown)] transition-colors hover:text-[var(--color-oatmeal-green-dark)] hover:underline"
                >
                  {part}
                </button>
              );
            }
          }
          return <React.Fragment key={index}>{part}</React.Fragment>;
        })}
      </React.Fragment>
    );
  }, [text, allTerms, selectTerm, currentTermId, onHover, onLeave]);

  return <>{parts}</>;
};

const LEVEL_BADGE: Record<GlossaryLevel, { label: string; className: string }> = {
  beginner: { label: '초급', className: 'bg-emerald-100 text-emerald-700' },
  intermediate: { label: '중급', className: 'bg-amber-100 text-amber-700' },
  advanced: { label: '고급', className: 'bg-rose-100 text-rose-700' },
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  '시장 기초': { bg: 'bg-sky-100', text: 'text-sky-700' },
  매매: { bg: 'bg-fuchsia-100', text: 'text-fuchsia-700' },
  '가치 지표': { bg: 'bg-violet-100', text: 'text-violet-700' },
  '기술적 지표': { bg: 'bg-orange-100', text: 'text-orange-700' },
  '포트폴리오 관리': { bg: 'bg-slate-100', text: 'text-slate-700' },
  전략: { bg: 'bg-indigo-100', text: 'text-indigo-700' },
};

const GlossaryDetailPanel = () => {
  const {
    selectedTermId,
    selectTerm,
    bookmarkedIds,
    toggleBookmark,
    terms,
    guideTerms,
    allTerms,
    goBack,
    historyIndex,
    isPanelExpanded,
    togglePanelExpand,
  } = useGlossaryStore();

  const [hoveredTerm, setHoveredTerm] = React.useState<GlossaryTerm | null>(null);
  const [hoverPos, setHoverPos] = React.useState({ x: 0, y: 0 });

  const handleHover = React.useCallback((term: GlossaryTerm, e: React.MouseEvent) => {
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    setHoverPos({ x: rect.left + rect.width / 2, y: rect.top });
    setHoveredTerm(term);
  }, []);

  const handleLeave = React.useCallback(() => {
    setHoveredTerm(null);
  }, []);

  const term = useMemo(
    () => allTerms.find((t) => t.id === selectedTermId),
    [allTerms, selectedTermId],
  );

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [selectedTermId]);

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
    <aside
      className={`flex flex-shrink-0 flex-col bg-white transition-all ${isPanelExpanded ? 'flex-1' : 'w-[360px] border-l border-[#e8e0c8]'}`}
    >
      {/* Header */}
      <div className="flex h-14 items-center justify-between border-b border-[#e8e0c8] px-5">
        <div className="flex items-center gap-3">
          <button
            onClick={goBack}
            disabled={historyIndex <= 0}
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 disabled:opacity-30 disabled:hover:bg-transparent"
            aria-label="뒤로 가기"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-zinc-500">용어 상세</span>
            <span className="h-3 w-px bg-zinc-300"></span>
            <span className="text-sm font-bold text-zinc-800">{term.term_ko}</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={togglePanelExpand}
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
            aria-label={isPanelExpanded ? '원래 크기로' : '크게 보기'}
          >
            {isPanelExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            onClick={() => {
              if (isPanelExpanded) togglePanelExpand();
              selectTerm(null);
            }}
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5">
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
                    ? 'fill-yellow-500 text-yellow-500'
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
          <div className="text-sm leading-relaxed text-zinc-600">
            <LinkedText
              text={term.easy_explanation}
              allTerms={allTerms}
              selectTerm={selectTerm}
              currentTermId={term.id}
              onHover={handleHover}
              onLeave={handleLeave}
            />
          </div>
        </div>

        {/* 상세 정의 */}
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <BookOpen size={14} className="text-zinc-400" />
            <span className="text-sm font-semibold text-zinc-600">상세 정의</span>
          </div>
          <div className="rounded-lg bg-zinc-50 p-3.5 text-sm leading-relaxed text-zinc-600">
            <LinkedText
              text={term.detailed_definition}
              allTerms={allTerms}
              selectTerm={selectTerm}
              currentTermId={term.id}
              onHover={handleHover}
              onLeave={handleLeave}
            />
          </div>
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
                  <span className="leading-relaxed">
                    <LinkedText
                      text={item}
                      allTerms={allTerms}
                      selectTerm={selectTerm}
                      currentTermId={term.id}
                      onHover={handleHover}
                      onLeave={handleLeave}
                    />
                  </span>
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
                  <div className="text-sm leading-relaxed text-zinc-500">
                    <LinkedText
                      text={ex.explanation}
                      allTerms={allTerms}
                      selectTerm={selectTerm}
                      currentTermId={term.id}
                      onHover={handleHover}
                      onLeave={handleLeave}
                    />
                  </div>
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
              <div className="text-sm leading-relaxed text-[var(--color-oatmeal-brown)]">
                <LinkedText
                  text={term.oatmeal_context}
                  allTerms={allTerms}
                  selectTerm={selectTerm}
                  currentTermId={term.id}
                  onHover={handleHover}
                  onLeave={handleLeave}
                />
              </div>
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
                  <span className="leading-relaxed">
                    <LinkedText
                      text={caution}
                      allTerms={allTerms}
                      selectTerm={selectTerm}
                      currentTermId={term.id}
                      onHover={handleHover}
                      onLeave={handleLeave}
                    />
                  </span>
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

      {/* Global Portal-like Tooltip */}
      {hoveredTerm && (
        <div
          className="animate-in fade-in pointer-events-none fixed z-[9999] mb-2 flex w-64 -translate-x-1/2 -translate-y-full flex-col rounded-xl border border-zinc-200 bg-white p-3 text-left shadow-xl transition-opacity"
          style={{ left: hoverPos.x, top: hoverPos.y - 8 }}
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="font-bold text-zinc-800">{hoveredTerm.term_ko}</span>
            <span className="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
              {hoveredTerm.category}
            </span>
          </div>
          <span className="line-clamp-3 text-xs leading-relaxed text-zinc-600">
            {hoveredTerm.short_definition || hoveredTerm.easy_explanation}
          </span>
          {/* Tooltip arrow */}
          <div className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-zinc-200 bg-white"></div>
        </div>
      )}
    </aside>
  );
};

export default GlossaryDetailPanel;
