'use client';

import React, { useMemo } from 'react';
import { FileQuestion } from 'lucide-react';
import GlossaryCard from './GlossaryCard';
import { useGlossaryStore } from '../store/glossaryStore';

const ITEMS_PER_PAGE = 8;

const GlossaryCardGrid = () => {
  const {
    selectedCategory,
    searchQuery,
    bookmarkedIds,
    currentPage,
    setPage,
    showBookmarksOnly,
    showGuideOnly,
    selectedLevels,
    terms,
    guideTerms,
    isLoading,
  } = useGlossaryStore();

  const filteredTerms = useMemo(() => {
    let result = showGuideOnly ? [...guideTerms] : [...terms];

    // 레벨 필터 (가이드 모드가 아닐 때만)
    if (!showGuideOnly && selectedLevels.size > 0) {
      result = result.filter((t) => selectedLevels.has(t.level));
    }

    // 북마크 필터
    if (showBookmarksOnly) {
      result = result.filter((t) => bookmarkedIds.has(t.id));
    }

    // 카테고리 필터
    if (selectedCategory !== '전체' && !showBookmarksOnly && !showGuideOnly) {
      result = result.filter((t) => t.category === selectedCategory);
    }

    // 검색어가 없을 때만 난이도 오름차순 정렬 (검색 결과는 서버의 RRF 랭킹 유지)
    if (!searchQuery) {
      const LEVEL_WEIGHT: Record<string, number> = {
        beginner: 1,
        intermediate: 2,
        advanced: 3,
        guide: 4,
      };

      result.sort((a, b) => {
        const weightA = LEVEL_WEIGHT[a.level] || 99;
        const weightB = LEVEL_WEIGHT[b.level] || 99;
        if (weightA !== weightB) {
          return weightA - weightB;
        }
        return a.term_ko.localeCompare(b.term_ko);
      });
    }

    return result;
  }, [
    selectedCategory,
    searchQuery,
    bookmarkedIds,
    showBookmarksOnly,
    showGuideOnly,
    selectedLevels,
    terms,
    guideTerms,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTerms.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTerms = filteredTerms.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const headerLabel = showGuideOnly
    ? '필수 용어'
    : showBookmarksOnly
      ? '북마크'
      : selectedCategory === '전체'
        ? '전체'
        : selectedCategory;

  return (
    <div className="flex flex-1 flex-col">
      {/* Results header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-zinc-700">{headerLabel}</h2>
          <span className="text-sm text-zinc-400">{filteredTerms.length}개 용어</span>
        </div>
        <span className="text-sm text-zinc-400">
          {safePage} / {totalPages} 페이지
        </span>
      </div>

      {/* Cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4">
          {Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => (
            <div
              key={`skeleton-${i}`}
              className="flex w-full flex-col items-start rounded-xl border border-zinc-100 bg-white p-5 text-left shadow-sm"
            >
              <div className="mb-2 flex w-full items-start justify-between">
                <div className="flex flex-col gap-2">
                  <div className="h-5 w-48 animate-pulse rounded-md bg-zinc-200" />
                  <div className="mt-1 flex items-center gap-1.5">
                    <div className="h-5 w-10 animate-pulse rounded-md bg-zinc-100" />
                    <div className="h-5 w-16 animate-pulse rounded-md bg-zinc-100" />
                  </div>
                </div>
                <div className="h-6 w-6 flex-shrink-0 animate-pulse rounded-md bg-zinc-100" />
              </div>
              <div className="mt-2 w-full space-y-2">
                <div className="h-4 w-full animate-pulse rounded-md bg-zinc-100" />
                <div className="h-4 w-[85%] animate-pulse rounded-md bg-zinc-100" />
              </div>
            </div>
          ))}
        </div>
      ) : paginatedTerms.length > 0 ? (
        <div className="grid grid-cols-2 gap-4">
          {paginatedTerms.map((term) => (
            <GlossaryCard key={term.id} term={term} />
          ))}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center py-20">
          <FileQuestion size={48} className="mb-4 text-zinc-200" />
          <p className="text-base font-medium text-zinc-400">
            {searchQuery
              ? `"${searchQuery}"에 대한 검색 결과가 없습니다.`
              : showBookmarksOnly
                ? '북마크한 용어가 없습니다.'
                : showGuideOnly
                  ? '필수 용어가 없습니다.'
                  : '해당 조건에 맞는 용어가 없습니다.'}
          </p>
          <p className="mt-1 text-sm text-zinc-300">
            {showBookmarksOnly
              ? '용어 카드의 북마크 아이콘을 눌러 추가해 보세요.'
              : '다른 조건을 선택하거나 검색어를 변경해 보세요.'}
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 &&
        (() => {
          const PAGE_GROUP_SIZE = 5;
          const currentGroup = Math.floor((safePage - 1) / PAGE_GROUP_SIZE);
          const groupStart = currentGroup * PAGE_GROUP_SIZE + 1;
          const groupEnd = Math.min(groupStart + PAGE_GROUP_SIZE - 1, totalPages);
          const visiblePages = Array.from(
            { length: groupEnd - groupStart + 1 },
            (_, i) => groupStart + i,
          );

          return (
            <div className="mt-6 flex items-center justify-center gap-1">
              {/* << 맨 처음 */}
              <button
                onClick={() => setPage(1)}
                disabled={safePage === 1}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-zinc-400 transition-colors hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent"
              >
                «
              </button>
              {/* < 이전 그룹 */}
              <button
                onClick={() => setPage(Math.max(1, groupStart - 1))}
                disabled={groupStart === 1}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-zinc-400 transition-colors hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent"
              >
                ‹
              </button>

              {visiblePages.map((page) => (
                <button
                  key={page}
                  onClick={() => setPage(page)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm transition-colors ${
                    page === safePage
                      ? 'bg-[var(--color-oatmeal-brown)] font-semibold text-white'
                      : 'text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  {page}
                </button>
              ))}

              {/* > 다음 그룹 */}
              <button
                onClick={() => setPage(Math.min(totalPages, groupEnd + 1))}
                disabled={groupEnd === totalPages}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-zinc-400 transition-colors hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent"
              >
                ›
              </button>
              {/* >> 맨 끝 */}
              <button
                onClick={() => setPage(totalPages)}
                disabled={safePage === totalPages}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-zinc-400 transition-colors hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent"
              >
                »
              </button>
            </div>
          );
        })()}
    </div>
  );
};

export default GlossaryCardGrid;
