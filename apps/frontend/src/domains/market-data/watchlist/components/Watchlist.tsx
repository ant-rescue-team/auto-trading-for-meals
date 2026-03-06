'use client';

import { useState, useEffect } from 'react';

import { useRouter } from 'next/navigation';

import { Star, RefreshCw } from 'lucide-react';

import useWatchlist from '@/domains/market-data/watchlist/hooks/useWatchlist';
import WatchlistItem from '@/domains/market-data/watchlist/components/WatchlistItem';

export default function Watchlist() {
  const router = useRouter();
  const { watchlistItemList, isLoading, error, fetchItems, removeItem } = useWatchlist();
  const [selectedSymbolId, setSelectedSymbolId] = useState<number | null>(null);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--color-oatmeal-green-dark)] px-4 py-3">
        <div className="flex items-center gap-1.5">
          <Star
            size={14}
            className="fill-none text-[var(--color-oatmeal-brown)]"
            strokeWidth={2.5}
          />
          <span className="text-sm font-bold text-gray-700">관심종목</span>
        </div>
        <span className="text-xs font-medium text-[var(--color-oatmeal-brown)]">
          {watchlistItemList.length}종목
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-1 py-1">
        {/* 로딩 상태 */}
        {isLoading ? (
          <div className="flex flex-col gap-2 p-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex animate-pulse items-center gap-2.5 px-3 py-2.5">
                <div className="h-4 w-4 shrink-0 rounded-full bg-[var(--color-oatmeal-green)]" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <div className="h-3.5 w-20 rounded bg-[var(--color-oatmeal-green)]" />
                  <div className="h-2.5 w-28 rounded bg-[var(--color-oatmeal-green)]/50" />
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <div className="h-3.5 w-16 rounded bg-[var(--color-oatmeal-green)]" />
                  <div className="h-2.5 w-12 rounded bg-[var(--color-oatmeal-green)]/50" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          /* 에러 상태 */
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-3 p-4">
            <span className="text-center text-sm text-gray-400">{error}</span>
            <button
              onClick={fetchItems}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--color-oatmeal-green)] px-3 py-1.5 text-xs font-medium text-[var(--color-oatmeal-brown)] transition-colors hover:bg-[var(--color-oatmeal-green-hover)]"
            >
              <RefreshCw size={12} />
              다시 시도
            </button>
          </div>
        ) : watchlistItemList.length === 0 ? (
          /* 빈 상태 */
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 p-4">
            <Star size={28} className="text-[var(--color-oatmeal-green-dark)]" />
            <span className="text-center text-sm text-gray-400">관심종목이 없습니다</span>
            <span className="text-center text-xs text-gray-300">
              종목 검색에서 ★을 눌러 추가하세요
            </span>
          </div>
        ) : (
          /* 관심종목 리스트 */
          <div className="flex flex-col">
            {watchlistItemList.map((item) => (
              <WatchlistItem
                key={item.id}
                symbolName={item.symbolName}
                symbolCode={item.symbolCode}
                market={item.market}
                sector={item.sector}
                price={item.price}
                changeRate={item.changeRate}
                isSelected={selectedSymbolId === item.symbolId}
                isFavorite={true}
                onToggleFavorite={() => {
                  removeItem(item.symbolId);
                }}
                onClick={() => {
                  setSelectedSymbolId(item.symbolId);
                  router.push(
                    `/market-data?symbol=${item.symbolCode}&symbol_id=${item.symbolId}&name=${encodeURIComponent(item.symbolName)}`,
                  );
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
