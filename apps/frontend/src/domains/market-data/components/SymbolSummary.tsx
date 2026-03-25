'use client';

import { useMemo } from 'react';
import { Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import InfoTooltip from '@/components/ui/InfoTooltip';
import { getSymbolById } from '@/domains/market-data/api/symbolApi';
import { getInvestmentIndicators } from '@/domains/market-data/api/marketInsightApi';
import { useCandles } from '@/domains/market-data/hooks/useCandles';
import { useRealtimePrice } from '@/domains/market-data/hooks/useRealtimePrice';
import useWatchlist from '@/domains/market-data/watchlist/hooks/useWatchlist';

const parseNumber = (value: string | number | null | undefined): number => {
  if (value === null || value === undefined) {
    return 0;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  const normalized = value.replace(/,/g, '').trim();
  if (!normalized) {
    return 0;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const parseOptionalNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const normalized = value.replace(/,/g, '').trim();
  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatMetricNumber = (
  value: number | null | undefined,
  fractionDigits = 2,
): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '-';
  }
  return value.toLocaleString('ko-KR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
};

const formatIntegerMetric = (value: number | null | undefined): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '-';
  }
  return Math.round(value).toLocaleString('ko-KR');
};

const formatMarketCapFromEok = (valueEok: number | null | undefined): string => {
  if (valueEok === null || valueEok === undefined || !Number.isFinite(valueEok)) {
    return '-';
  }

  if (Math.abs(valueEok) >= 10_000) {
    const trillion = valueEok / 10_000;
    return `${trillion.toLocaleString('ko-KR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}조`;
  }

  return `${Math.round(valueEok).toLocaleString('ko-KR')}억`;
};

const formatVolumeCompact = (value: number | null | undefined): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '-';
  }

  if (Math.abs(value) >= 1_000) {
    return `${Math.round(value / 1_000).toLocaleString('ko-KR')}K`;
  }

  return Math.round(value).toLocaleString('ko-KR');
};

const parseCandleTime = (time: string): Date => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(time)) {
    return new Date(`${time}T00:00:00`);
  }
  return new Date(time.replace(' ', 'T'));
};

interface SymbolSummaryProps {
  symbolId: number;
  symbolCode?: string;
  symbolName?: string;
  show52w?: boolean;
}

export default function SymbolSummary({
  symbolId,
  symbolCode,
  symbolName,
  show52w = true,
}: SymbolSummaryProps) {
  const normalizedSymbolCode = (symbolCode ?? '').trim().toUpperCase();
  const { data: symbolInfo } = useQuery({
    queryKey: ['symbol-info', symbolId],
    queryFn: () => getSymbolById(symbolId),
    enabled: Number.isFinite(symbolId) && symbolId > 0,
    staleTime: 5 * 60 * 1000,
  });

  const apiSymbolCode = symbolInfo?.code?.trim().toUpperCase() ?? '';
  const resolvedSymbolCode = normalizedSymbolCode || apiSymbolCode || '-';
  const { data: realtimePrice } = useRealtimePrice(
    resolvedSymbolCode !== '-' ? resolvedSymbolCode : null,
  );
  const { data: indicatorData } = useQuery({
    queryKey: ['market-investment-indicators', symbolId],
    queryFn: () => getInvestmentIndicators(symbolId),
    enabled: Number.isFinite(symbolId) && symbolId > 0,
    staleTime: 5 * 60 * 1000,
  });
  const resolvedSymbolName = symbolName || symbolInfo?.name || `종목 ${symbolId}`;
  const resolvedSector = symbolInfo?.sector || '-';

  const {
    data: dailyCandles,
    isLoading: isDailyCandlesLoading,
    isFetching: isDailyCandlesFetching,
    isPlaceholderData: isDailyCandlesPlaceholder,
  } = useCandles(symbolId, '1D', { keepPrevious: false });
  const { watchlistItemList, addItem, removeItem } = useWatchlist();
  const isFavorite = watchlistItemList.some((item) => item.symbolId === symbolId);

  const handleToggleFavorite = () => {
    if (isFavorite) {
      removeItem(symbolId);
    } else {
      addItem(symbolId);
    }
  };

  const hasRealtime = !!(realtimePrice && realtimePrice.currentPrice);
  const latestDaily = useMemo(() => {
    const candles = dailyCandles ?? [];
    if (candles.length === 0) {
      return null;
    }

    return candles.reduce((latest, current) => {
      const latestTime = parseCandleTime(latest.time).getTime();
      const currentTime = parseCandleTime(current.time).getTime();

      if (!Number.isFinite(latestTime)) return current;
      if (!Number.isFinite(currentTime)) return latest;
      return currentTime > latestTime ? current : latest;
    });
  }, [dailyCandles]);

  const hasFallback =
    !hasRealtime &&
    !!latestDaily &&
    !isDailyCandlesLoading &&
    !isDailyCandlesFetching &&
    !isDailyCandlesPlaceholder;
  const fallbackPrice = latestDaily?.close ?? 0;
  const fallbackAmount =
    latestDaily && Number.isFinite(latestDaily.open) ? latestDaily.close - latestDaily.open : 0;
  const fallbackRate =
    latestDaily && latestDaily.open !== 0 ? (fallbackAmount / latestDaily.open) * 100 : 0;

  const currentPrice = hasRealtime
    ? parseNumber(realtimePrice?.currentPrice)
    : hasFallback
      ? fallbackPrice
      : null;

  const changeRate = hasRealtime
    ? parseNumber(realtimePrice?.changeRate)
    : hasFallback
      ? fallbackRate
      : null;

  const changeAmountRaw = hasRealtime
    ? parseNumber(realtimePrice?.changeAmount)
    : hasFallback
      ? fallbackAmount
      : null;

  const signCode = realtimePrice?.changeSign ?? '';
  const isPositive =
    changeAmountRaw !== null &&
    (hasRealtime
      ? signCode === '1' || signCode === '2' || changeAmountRaw > 0
      : (changeRate ?? 0) > 0);
  const isNegative =
    changeAmountRaw !== null &&
    (hasRealtime
      ? signCode === '4' || signCode === '5' || changeAmountRaw < 0
      : (changeRate ?? 0) < 0);

  const changeArrow = isPositive ? '▲' : isNegative ? '▼' : '';
  const changeColorClass = isPositive
    ? 'text-positive'
    : isNegative
      ? 'text-negative'
      : 'text-gray-500';
  const signedRatePrefix = isPositive ? '+' : isNegative ? '-' : '';
  const changeText =
    changeAmountRaw === null || changeRate === null
      ? '-- (--%)'
      : `${Math.abs(Math.round(changeAmountRaw)).toLocaleString()} (${signedRatePrefix}${Math.abs(changeRate).toFixed(2)}%)`;

  const latestIndicator = useMemo(() => {
    const years = indicatorData?.years ?? [];
    if (years.length === 0) {
      return null;
    }

    const sorted = [...years].sort((a, b) => a.fiscalYear - b.fiscalYear);
    const latestActual = [...sorted].reverse().find((year) => !year.isEstimate);
    return latestActual ?? sorted[sorted.length - 1];
  }, [indicatorData]);

  const marketCapLabel = formatMarketCapFromEok(parseOptionalNumber(realtimePrice?.marketCap));
  const perLabel = formatMetricNumber(
    parseOptionalNumber(realtimePrice?.per) ?? parseOptionalNumber(latestIndicator?.per),
    2,
  );
  const pbrLabel = formatMetricNumber(
    parseOptionalNumber(realtimePrice?.pbr) ?? parseOptionalNumber(latestIndicator?.pbr),
    2,
  );
  const epsLabel = formatIntegerMetric(
    parseOptionalNumber(realtimePrice?.eps) ?? parseOptionalNumber(latestIndicator?.eps),
  );
  const foreignOwnershipLabel = (() => {
    const foreign = parseOptionalNumber(realtimePrice?.foreignOwnershipPct);
    if (foreign === null) {
      return '-';
    }
    return `${foreign.toFixed(2)}%`;
  })();
  const volumeLabel = formatVolumeCompact(
    parseOptionalNumber(realtimePrice?.accumulatedVolume) ?? (latestDaily?.volume ?? null),
  );

  const { low52w, high52w } = useMemo(() => {
    const candles = dailyCandles ?? [];
    if (candles.length === 0) {
      return { low52w: null, high52w: null };
    }

    const from = new Date();
    from.setDate(from.getDate() - 365);

    const recent = candles.filter((c) => {
      const parsed = parseCandleTime(c.time);
      return Number.isFinite(parsed.getTime()) && parsed >= from;
    });
    const target = recent.length > 0 ? recent : candles;

    const low = Math.min(...target.map((c) => c.low));
    const high = Math.max(...target.map((c) => c.high));

    return {
      low52w: Number.isFinite(low) ? low : null,
      high52w: Number.isFinite(high) ? high : null,
    };
  }, [dailyCandles]);

  const is52wReady =
    show52w &&
    !isDailyCandlesLoading &&
    !isDailyCandlesFetching &&
    !isDailyCandlesPlaceholder &&
    low52w !== null &&
    high52w !== null &&
    currentPrice !== null;

  const range = is52wReady ? Math.max(0, high52w - low52w) : 0;
  const currentPos =
    is52wReady && range !== 0 && currentPrice !== null ? ((currentPrice - low52w) / range) * 100 : 50;
  const currentPosClamped = Math.max(0, Math.min(100, currentPos));
  const currentDotClass = isPositive ? 'bg-positive' : isNegative ? 'bg-negative' : 'bg-gray-500';

  return (
    <div className="flex w-full flex-col gap-6 border-b border-gray-200 bg-white px-5 py-4">
      <div className="flex items-start justify-between">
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
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              {resolvedSymbolName}
            </h1>
            <span className="rounded border border-gray-300 px-2 py-0.5 text-sm font-medium tracking-wider text-gray-600">
              {resolvedSymbolCode}
            </span>
            <span className="rounded bg-gray-900 px-2 py-0.5 text-sm font-medium text-white">
              {resolvedSector}
            </span>
          </div>

          <div className="mt-1 flex items-baseline gap-3">
            {currentPrice === null ? (
              <span className="text-4xl font-extrabold tracking-tighter text-transparent select-none">
                000,000
              </span>
            ) : (
              <span className="text-4xl font-extrabold tracking-tighter text-gray-900">
                {Math.round(currentPrice).toLocaleString()}
              </span>
            )}
            <div
              className={`${changeColorClass} flex items-center text-lg font-semibold tracking-tight`}
            >
              {currentPrice === null ? (
                <span className="text-transparent select-none">▲ 0 (+0.00%)</span>
              ) : (
                <>
                  <span>{changeArrow}</span>
                  <span className="ml-1">{changeText}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-1 grid grid-cols-3 gap-x-10 gap-y-3 text-sm">
          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              시가총액
              <InfoTooltip content="기업의 시장 가치" />
            </span>
            <span className="font-semibold text-gray-800">{marketCapLabel}</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              PER
              <InfoTooltip content="주가수익비율" />
            </span>
            <span className="font-semibold text-gray-800">{perLabel}</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              외국인
              <InfoTooltip content="외국인 보유 비중" />
            </span>
            <span className="font-semibold text-gray-800">{foreignOwnershipLabel}</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              거래량
              <InfoTooltip content="당일 누적 거래량" />
            </span>
            <span className="font-semibold text-gray-800">{volumeLabel}</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              PBR
              <InfoTooltip content="주가순자산비율" />
            </span>
            <span className="font-semibold text-gray-800">{pbrLabel}</span>
          </div>

          <div className="flex w-full items-center justify-between">
            <span className="flex items-center gap-1 font-medium text-gray-400">
              EPS
              <InfoTooltip content="주당순이익" />
            </span>
            <span className="font-semibold text-gray-800">{epsLabel}</span>
          </div>
        </div>
      </div>

      <div className="flex w-full items-center gap-4">
        <span className="w-8 text-xs font-bold text-gray-300">52W</span>
        {is52wReady ? (
          <span className="text-negative w-14 text-right text-sm font-semibold">
            {Math.round(low52w).toLocaleString()}
          </span>
        ) : (
          <span className="w-14 text-right text-sm font-semibold text-transparent select-none">
            000,000
          </span>
        )}

        <div className="relative mx-2 flex h-1.5 flex-1 items-center rounded-full bg-gray-100">
          {is52wReady && (
            <>
              <div
                className={`absolute top-0 left-0 h-full rounded-l-full ${currentDotClass}`}
                style={{ width: `${currentPosClamped}%` }}
              />
              <div
                className={`absolute -top-6 -translate-x-1/2 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white ${currentDotClass}`}
                style={{ left: `${currentPosClamped}%` }}
              >
                {Math.round(currentPrice).toLocaleString()}
              </div>
              <div
                className={`absolute h-3 w-3 rounded-full border-2 border-white shadow-sm ${currentDotClass}`}
                style={{ left: `${currentPosClamped}%`, transform: 'translate(-50%, 0)' }}
              />
            </>
          )}
        </div>

        {is52wReady ? (
          <span className="text-positive w-14 text-sm font-semibold">
            {Math.round(high52w).toLocaleString()}
          </span>
        ) : (
          <span className="w-14 text-sm font-semibold text-transparent select-none">000,000</span>
        )}
      </div>
    </div>
  );
}
