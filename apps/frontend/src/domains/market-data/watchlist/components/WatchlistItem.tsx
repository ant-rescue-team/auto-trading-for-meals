'use client';

import { Star, TrendingUp, TrendingDown } from 'lucide-react';
import { useRealtimePrice } from '@/domains/market-data/hooks/useRealtimePrice';

interface WatchlistItemProps {
  symbolName: string;
  symbolCode: string;
  market: string;
  sector: string;
  isSelected: boolean;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onClick: () => void;
}

export default function WatchlistItem({
  symbolName,
  symbolCode,
  sector,
  isSelected,
  isFavorite,
  onToggleFavorite,
  onClick,
}: WatchlistItemProps) {
  const { data: realtimeData } = useRealtimePrice(symbolCode);
  const price = parseFloat(realtimeData?.currentPrice || '0');
  const changeRate = parseFloat(realtimeData?.changeRate || '0');
  const getChangeColor = (rate: number) => {
    if (rate > 0) return 'text-[var(--color-positive)]';
    if (rate < 0) return 'text-[var(--color-negative)]';
    return 'text-gray-400';
  };

  const formatChangeRate = (rate: number) => {
    const arrow = rate > 0 ? '▲' : rate < 0 ? '▼' : '';
    const sign = rate > 0 ? '+' : '';
    return `${arrow} ${sign}${rate.toFixed(2)}%`;
  };

  const formatPrice = (value: number) => value.toLocaleString();

  return (
    <div
      onClick={onClick}
      className={`group flex cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 transition-colors ${
        isSelected
          ? 'border-l-2 border-[var(--color-oatmeal-brown)] bg-[var(--color-oatmeal-green)]/50'
          : 'hover:bg-[var(--color-oatmeal-green)]/30'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          className="shrink-0 transition-all duration-200 hover:scale-125 active:scale-95"
          title={isFavorite ? '관심종목에서 제거' : '관심종목에 추가'}
        >
          <Star
            size={20}
            strokeWidth={1.8}
            className={`transition-all duration-200 ${
              isFavorite
                ? 'fill-amber-400 text-amber-400 hover:fill-amber-500 hover:text-amber-500'
                : 'fill-none text-gray-300 hover:text-amber-400'
            }`}
          />
        </button>

        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-gray-900">{symbolName}</span>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-gray-400">{symbolCode}</span>
            <span className="rounded bg-[var(--color-oatmeal-green-dark)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-oatmeal-brown)]">
              {sector}
            </span>
          </div>
        </div>
      </div>

      <div className="ml-3 flex shrink-0 flex-col items-end">
        <span className="text-sm font-bold text-gray-800">{formatPrice(price)}</span>
        <span className={`mt-0.5 text-[11px] font-medium ${getChangeColor(changeRate)}`}>
          {formatChangeRate(changeRate)}
        </span>
      </div>
    </div>
  );
}
