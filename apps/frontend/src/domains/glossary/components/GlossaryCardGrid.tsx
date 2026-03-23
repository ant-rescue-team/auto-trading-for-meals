'use client';

import React, { useMemo } from 'react';
import { useGlossaryStore } from '../store/glossaryStore';
import { glossaryTerms } from '../mock/glossaryData';
import GlossaryCard from './GlossaryCard';
import Pagination from './Pagination';

const ITEMS_PER_PAGE = 8;

const GlossaryCardGrid = () => {
  const { selectedCategory, searchQuery, bookmarkedIds, currentPage, setPage } = useGlossaryStore();

  const filteredTerms = useMemo(() => {
    let terms = glossaryTerms;

    // Category filter
    if (selectedCategory !== '전체') {
      terms = terms.filter((t) => t.category === selectedCategory);
    }

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      terms = terms.filter(
        (t) =>
          t.nameKo.toLowerCase().includes(query) ||
          t.nameEn.toLowerCase().includes(query) ||
          t.description.toLowerCase().includes(query),
      );
    }

    return terms;
  }, [selectedCategory, searchQuery, bookmarkedIds]);

  const totalPages = Math.max(1, Math.ceil(filteredTerms.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTerms = filteredTerms.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const categoryLabel = selectedCategory === '전체' ? '전체' : selectedCategory;

  return (
    <div className="flex flex-1 flex-col">
      {/* Header */}
      <div className="flex items-center justify-between pb-4">
        <div className="flex items-baseline gap-3">
          <span className="text-sm font-semibold text-zinc-700">{categoryLabel}</span>
          <span className="text-sm text-zinc-400">{filteredTerms.length}개 용어</span>
        </div>
        <span className="text-sm text-zinc-400">
          {safePage} / {totalPages} 페이지
        </span>
      </div>

      {/* Grid */}
      {paginatedTerms.length > 0 ? (
        <div className="grid grid-cols-2 gap-4">
          {paginatedTerms.map((term) => (
            <GlossaryCard key={term.id} term={term} />
          ))}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center py-20">
          <div className="text-center">
            <p className="text-base font-medium text-zinc-400">
              {searchQuery
                ? `"${searchQuery}"에 대한 검색 결과가 없습니다.`
                : '해당 카테고리에 용어가 없습니다.'}
            </p>
            <p className="mt-1 text-sm text-zinc-300">
              다른 카테고리를 선택하거나 검색어를 변경해 보세요.
            </p>
          </div>
        </div>
      )}

      {/* Pagination */}
      <Pagination currentPage={safePage} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
};

export default GlossaryCardGrid;
