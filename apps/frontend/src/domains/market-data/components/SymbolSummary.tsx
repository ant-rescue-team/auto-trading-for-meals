'use client';

import { useSearchParams } from 'next/navigation';
import { Star } from 'lucide-react';

import Tooltip from '@/components/ui/Tooltip';
import InfoTooltip from '@/components/ui/InfoTooltip';
import useWatchlist from '@/domains/market-data/watchlist/hooks/useWatchlist';
import MOCK_PRICE_DATA from '@/domains/market-data/watchlist/mock/mockPriceData.json';

type MockPriceInfo = { name: string; sector: string; price: number; changeRate: number };
const mockDataMap = MOCK_PRICE_DATA as Record<string, MockPriceInfo>;

export default function SymbolSummary() {
  const searchParams = useSearchParams();

  // URL 쿼리 파라미터에서 종목 정보 읽기 (없으면 기본값: 삼성전자)
  const symbolCode = searchParams.get('symbol') || '005930';
  const symbolIdStr = searchParams.get('id');
  const symbolId = symbolIdStr ? parseInt(symbolIdStr, 10) : 1;
  const urlName = searchParams.get('name');

  // mock 데이터에서 해당 종목 정보 가져오기
  const mockInfo = mockDataMap[symbolCode] || mockDataMap['005930'];
  const symbolName = urlName || mockInfo.name;

  const { watchlistItemList, addItem, removeItem } = useWatchlist();

  const isFavorite = watchlistItemList.some((item) => item.symbolCode === symbolCode);

  const handleToggleFavorite = () => {
    if (isFavorite) {
      removeItem(symbolId);
    } else {
      addItem(symbolId);
    }
  };

  /** 등락률 표시 포맷 및 색상 */
  const formatChangeRate = (rate: number) => {
    const isPositive = rate > 0;
    const arrow = isPositive ? '▲' : rate < 0 ? '▼' : '';
    const sign = isPositive ? '+' : '';
    const colorClass = isPositive ? 'text-positive' : rate < 0 ? 'text-negative' : 'text-gray-500';

    // 임의의 가격 변동액 (mock)
    const mockChangeAmount = Math.abs(Math.round((mockInfo.price * rate) / 100));

    return {
      arrow,
      text: `${mockChangeAmount.toLocaleString()} (${sign}${rate.toFixed(2)}%)`,
      colorClass,
    };
  };

  const changeInfo = formatChangeRate(mockInfo.changeRate);

  return (
    <div className="mb-4 flex w-full flex-col gap-6 rounded-lg border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        {/* Left: Name, Code, Price */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleFavorite}
              className="shrink-0 transition-all duration-200 hover:scale-125 active:scale-95"
              title={isFavorite ? '관심종목에서 제거' : '관심종목에 추가'}
            >
              <Star
                size={22}
                strokeWidth={1.8}
                className={`transition-all duration-200 ${
                  isFavorite
                    ? 'fill-amber-400 text-amber-400 hover:fill-amber-500 hover:text-amber-500'
                    : 'fill-none text-gray-300 hover:text-amber-400'
                }`}
              />
            </button>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">{symbolName}</h1>
            <span className="rounded border border-gray-300 px-2 py-0.5 text-sm font-medium tracking-wider text-gray-600">
              {symbolCode}
            </span>
            <span className="rounded bg-gray-900 px-2 py-0.5 text-sm font-medium text-white">
              {mockInfo.sector}
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-4xl font-extrabold tracking-tighter text-gray-900">
              {mockInfo.price.toLocaleString()}
            </span>
            <div
              className={`${changeInfo.colorClass} flex items-center text-lg font-semibold tracking-tight`}
            >
              <span>{changeInfo.arrow}</span>
              <span className="ml-1">{changeInfo.text}</span>
            </div>
          </div>
        </div>

        {/* Right: Stats Grid */}
        <div className="mt-1 grid grid-cols-3 gap-x-10 gap-y-3 text-sm">
          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              시가총액
              <InfoTooltip content="발행 주식수 × 현재 주가 (기업의 시장 가치)" />
            </span>
            <span className="font-semibold text-gray-800">482.5조</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              PER
              <InfoTooltip
                content={
                  <span className="flex items-center gap-1">
                    주가수익비율 (주가를
                    <Tooltip content="당기순이익을 주식수로 나눈 값 (EPS)" isNested>
                      <span className="cursor-help underline decoration-gray-400 decoration-dashed underline-offset-[3px]">
                        주당순이익
                      </span>
                    </Tooltip>
                    으로 나눈 값)
                  </span>
                }
              />
            </span>
            <span className="font-semibold text-gray-800">12.8</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              외국인
              <InfoTooltip content="외국인 투자자의 보유 주식 비율" />
            </span>
            <span className="font-semibold text-gray-800">55.2%</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              거래량
              <InfoTooltip content="하루 동안 거래된 주식의 총 수량" />
            </span>
            <span className="font-semibold text-gray-800">15,420K</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              PBR
              <InfoTooltip
                content={
                  <span className="flex items-center gap-1">
                    주가순자산비율 (주가를
                    <Tooltip content="순자산을 주식수로 나눈 값 (BPS)" isNested>
                      <span className="cursor-help underline decoration-gray-400 decoration-dashed underline-offset-[3px]">
                        주당순자산
                      </span>
                    </Tooltip>
                    으로 나눈 값)
                  </span>
                }
              />
            </span>
            <span className="font-semibold text-gray-800">1.21</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              EPS
              <InfoTooltip
                content={
                  <span className="flex items-center gap-1">
                    주당순이익 (
                    <Tooltip content="기업이 경영 활동을 통해 얻은 최종 순수익" isNested>
                      <span className="cursor-help underline decoration-gray-400 decoration-dashed underline-offset-[3px]">
                        당기순이익
                      </span>
                    </Tooltip>
                    을 주식수로 나눈 값)
                  </span>
                }
              />
            </span>
            <span className="font-semibold text-gray-800">6,312</span>
          </div>
        </div>
      </div>

      {/* Bottom: 52-Week Range */}
      <div className="flex w-full items-center gap-4">
        <span className="w-8 text-xs font-bold text-gray-300">52W</span>
        <span className="text-negative w-14 text-right text-sm font-semibold">59,000</span>

        {/* Range Slider Visualization */}
        <div className="relative mx-2 flex h-1.5 flex-1 items-center rounded-full bg-gray-100">
          {/* Filled bar representing current price position */}
          <div
            className="bg-positive absolute top-0 left-0 h-full rounded-l-full"
            style={{ width: '73%' }}
          />
          {/* Position Knob */}
          <div
            className="bg-positive absolute h-3 w-3 rounded-full border-2 border-white shadow-sm"
            style={{ left: '73%', transform: 'translate(-50%, 0)' }}
          />
        </div>

        <span className="text-positive w-14 text-sm font-semibold">88,900</span>
      </div>
    </div>
  );
}
