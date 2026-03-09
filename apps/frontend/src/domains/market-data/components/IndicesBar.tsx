'use client';

import indicesData from '@/domains/market-data/mock/indicesData.json';
import { MARKET_INDEX_SYMBOL_IDS } from '@/domains/market-data/constants/marketSymbols';
import { useRealtimePrice } from '@/domains/market-data/hooks/useRealtimePrice';

type IndexCard = {
  name: string;
  code: string;
  symbolId: number;
  fallbackValue: number;
  fallbackRate: number;
};

const INDEX_CARDS: IndexCard[] = [
  {
    name: 'KOSPI',
    code: '0001',
    symbolId: MARKET_INDEX_SYMBOL_IDS.KOSPI,
    fallbackValue: indicesData[0].value,
    fallbackRate: indicesData[0].changeRate,
  },
  {
    name: 'KOSDAQ',
    code: '1001',
    symbolId: MARKET_INDEX_SYMBOL_IDS.KOSDAQ,
    fallbackValue: indicesData[1].value,
    fallbackRate: indicesData[1].changeRate,
  },
  {
    name: 'KOSPI200',
    code: '2001',
    symbolId: MARKET_INDEX_SYMBOL_IDS.KOSPI200,
    fallbackValue: indicesData[2].value,
    fallbackRate: indicesData[2].changeRate,
  },
];

const parseNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const cleaned = value.replace(/,/g, '').trim();
  if (!cleaned) {
    return null;
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatIndexValue = (value: number): string =>
  value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatChangeRate = (rate: number): string => {
  const sign = rate > 0 ? '+' : '';
  return `${sign}${rate.toFixed(2)}%`;
};

const getChangeColor = (rate: number) => {
  if (rate > 0) return 'text-[var(--color-positive)]';
  if (rate < 0) return 'text-[var(--color-negative)]';
  return 'text-gray-500';
};

function IndexCardItem({ card }: { card: IndexCard }) {
  const { data } = useRealtimePrice(card.code);

  const value = parseNumber(data?.currentPrice) ?? card.fallbackValue;
  const changeRate = parseNumber(data?.changeRate) ?? card.fallbackRate;

  return (
    <div className="flex flex-1 flex-col items-center rounded-lg border border-[var(--color-oatmeal-green-dark)] bg-[#f8f6f0] p-2">
      <span className="text-xs font-medium text-gray-500">{card.name}</span>
      <span className={`text-base font-bold ${getChangeColor(changeRate)}`}>
        {formatIndexValue(value)}
      </span>
      <span className={`text-[11px] font-medium ${getChangeColor(changeRate)}`}>
        {formatChangeRate(changeRate)}
      </span>
    </div>
  );
}

export default function IndicesBar() {
  return (
    <div className="flex shrink-0 gap-2 border-b border-[var(--color-oatmeal-green-dark)] p-4">
      {INDEX_CARDS.map((card) => (
        <IndexCardItem key={card.code} card={card} />
      ))}
    </div>
  );
}
