'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Building2, Clock3, Loader2, Star, X, ExternalLink } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCandles } from '@/domains/market-data/hooks/useCandles';
import { useRealtimePrice } from '@/domains/market-data/hooks/useRealtimePrice';
import { getSymbolById, querySymbols } from '@/domains/market-data/api/symbolApi';
import InvestmentIndicators from '@/domains/market-data/components/InvestmentIndicators';
import FinancialTab from '@/domains/market-data/components/FinancialTab';
import useWatchlist from '@/domains/market-data/watchlist/hooks/useWatchlist';
import { fetchStrategyBacktestReturns } from '@/domains/strategy/api/strategyBacktestApi';

type CandleTimeframe = '1D' | '1W' | '1M';
type FinancialView = 'indicators' | 'financial';
type ChartScope = 'backtest' | 'market';

type StockInsightTarget = {
  symbolId: number | null;
  code: string;
  name: string;
};

type BacktestStockInsightModalProps = {
  stock: StockInsightTarget | null;
  backtestId: string;
  strategyLabel?: string | null;
  onClose: () => void;
};

type ChartRow = {
  time: string;
  close: number;
  volume: number;
  ma20?: number | null;
  ma60?: number | null;
};

const TIMEFRAMES: CandleTimeframe[] = ['1D', '1W', '1M'];
const MARKET_WINDOW_SIZE: Record<CandleTimeframe, number> = {
  '1D': 180,
  '1W': 156,
  '1M': 120,
};

const formatTickLabel = (value: string, timeframe: CandleTimeframe): string => {
  if (timeframe === '1D') {
    return value.slice(5);
  }
  return value.length >= 10 ? value.slice(2, 10) : value;
};

const toDateKey = (value: string): string => (value.length >= 10 ? value.slice(0, 10) : value);
const parseNumber = (value: string | number | null | undefined): number => {
  if (value == null) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const normalized = value.replace(/,/g, '').trim();
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toMovingAverage = (rows: ChartRow[], period: number): Array<number | null> =>
  rows.map((_, index) => {
    if (index < period - 1) return null;
    const slice = rows.slice(index - period + 1, index + 1);
    const sum = slice.reduce((acc, row) => acc + row.close, 0);
    return sum / period;
  });

export function BacktestStockInsightModal({
  stock,
  backtestId,
  strategyLabel,
  onClose,
}: BacktestStockInsightModalProps) {
  const router = useRouter();
  const [timeframe, setTimeframe] = useState<CandleTimeframe>('1D');
  const [chartScope, setChartScope] = useState<ChartScope>('backtest');
  const [activeFinancialView, setActiveFinancialView] = useState<FinancialView>('indicators');
  const [isBookmarkSaving, setIsBookmarkSaving] = useState(false);

  useEffect(() => {
    if (!stock) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stock, onClose]);

  const symbolId = stock?.symbolId ?? 0;
  const hasBacktestSymbolId = Boolean(stock?.symbolId && stock.symbolId > 0);
  const normalizedStockCode = (stock?.code ?? '').trim().toUpperCase();

  const { data: symbolCandidates } = useQuery({
    queryKey: ['backtest-insight-symbol-candidates', normalizedStockCode],
    queryFn: async () => {
      if (!normalizedStockCode) return null;
      return querySymbols({
        keyword: normalizedStockCode,
        size: 20,
      });
    },
    enabled: !hasBacktestSymbolId && normalizedStockCode.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const resolvedSymbolId = useMemo(() => {
    if (hasBacktestSymbolId) return symbolId;
    const candidates = symbolCandidates?.content ?? [];
    const exact = candidates.find((item) => item.code.trim().toUpperCase() === normalizedStockCode);
    return exact?.id ?? 0;
  }, [hasBacktestSymbolId, symbolCandidates, normalizedStockCode, symbolId]);

  const hasSymbolId = resolvedSymbolId > 0;
  const { watchlistItemList, fetchItems, addItem, removeItem } = useWatchlist();
  const isFavorite =
    hasSymbolId && watchlistItemList.some((item) => item.symbolId === resolvedSymbolId);

  useEffect(() => {
    if (!stock || !hasSymbolId) return;
    void fetchItems();
  }, [stock, hasSymbolId, fetchItems]);

  const handleToggleFavorite = async () => {
    if (!hasSymbolId || isBookmarkSaving) return;

    try {
      setIsBookmarkSaving(true);
      if (isFavorite) {
        await removeItem(resolvedSymbolId);
      } else {
        await addItem(resolvedSymbolId);
      }
    } finally {
      setIsBookmarkSaving(false);
    }
  };

  const { data: symbolInfo } = useQuery({
    queryKey: ['backtest-insight-symbol', resolvedSymbolId],
    queryFn: () => getSymbolById(resolvedSymbolId),
    enabled: hasSymbolId,
    staleTime: 5 * 60 * 1000,
  });
  const resolvedRealtimeCode =
    symbolInfo?.code?.trim().toUpperCase() || normalizedStockCode || null;
  const { data: realtimePrice } = useRealtimePrice(resolvedRealtimeCode);
  const realtimeCurrentPrice = parseNumber(realtimePrice?.currentPrice);
  const realtimeChangeAmount = parseNumber(realtimePrice?.changeAmount);
  const realtimeChangeRate = parseNumber(realtimePrice?.changeRate);
  const realtimeChangeSign = realtimePrice?.changeSign ?? '';

  const { data: backtestReturns, isLoading: isBacktestRangeLoading } = useQuery({
    queryKey: ['backtest-insight-range', backtestId],
    queryFn: () => fetchStrategyBacktestReturns(backtestId),
    enabled: Boolean(stock && backtestId),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!stock) return;
    setChartScope('backtest');
  }, [stock]);

  const backtestRange = useMemo(() => {
    const dates = (backtestReturns?.returns ?? [])
      .map((item) => item.date)
      .filter((value): value is string => Boolean(value))
      .sort((left, right) => left.localeCompare(right));
    if (dates.length === 0) {
      return null;
    }
    return { from: dates[0], to: dates[dates.length - 1] };
  }, [backtestReturns]);

  const {
    data: rawCandles,
    isLoading: isCandlesLoading,
    isFetching: isCandlesFetching,
  } = useCandles(hasSymbolId ? resolvedSymbolId : 0, timeframe);

  const chartData = useMemo<ChartRow[]>(() => {
    if (!rawCandles) return [];
    return [...rawCandles]
      .map((row) => ({
        time: row.time,
        close: row.close,
        volume: row.volume,
      }))
      .sort((left, right) => left.time.localeCompare(right.time));
  }, [rawCandles]);

  const scopedChartData = useMemo<ChartRow[]>(() => {
    if (chartScope === 'market') {
      const windowSize = MARKET_WINDOW_SIZE[timeframe];
      const sliced = chartData.slice(-windowSize);
      if (
        sliced.length === 0 ||
        !Number.isFinite(realtimeCurrentPrice) ||
        realtimeCurrentPrice <= 0
      ) {
        return sliced;
      }
      const next = [...sliced];
      const lastIndex = next.length - 1;
      next[lastIndex] = { ...next[lastIndex], close: realtimeCurrentPrice };
      return next;
    }
    if (!backtestRange) {
      return chartData;
    }
    return chartData.filter((row) => {
      const dateKey = toDateKey(row.time);
      return dateKey >= backtestRange.from && dateKey <= backtestRange.to;
    });
  }, [chartData, chartScope, timeframe, backtestRange, realtimeCurrentPrice]);

  const renderedChartData = useMemo<ChartRow[]>(() => {
    if (chartScope !== 'market') {
      return scopedChartData;
    }
    const ma20 = toMovingAverage(scopedChartData, 20);
    const ma60 = toMovingAverage(scopedChartData, 60);
    return scopedChartData.map((row, index) => ({
      ...row,
      ma20: ma20[index],
      ma60: ma60[index],
    }));
  }, [chartScope, scopedChartData]);

  const latest =
    renderedChartData.length > 0 ? renderedChartData[renderedChartData.length - 1] : null;
  const previous =
    renderedChartData.length > 1 ? renderedChartData[renderedChartData.length - 2] : null;
  const change = latest && previous ? latest.close - previous.close : 0;
  const changeRate =
    latest && previous && previous.close !== 0 ? (change / previous.close) * 100 : 0;
  const hasRealtimePrice = Number.isFinite(realtimeCurrentPrice) && realtimeCurrentPrice > 0;
  const fallbackIsPositive = change > 0;
  const fallbackIsNegative = change < 0;
  const realtimeIsPositive =
    realtimeChangeSign === '1' || realtimeChangeSign === '2' || realtimeChangeAmount > 0;
  const realtimeIsNegative =
    realtimeChangeSign === '4' || realtimeChangeSign === '5' || realtimeChangeAmount < 0;
  const isPositive = hasRealtimePrice ? realtimeIsPositive : fallbackIsPositive;
  const isNegative = hasRealtimePrice ? realtimeIsNegative : fallbackIsNegative;
  const displayPrice = hasRealtimePrice ? realtimeCurrentPrice : (latest?.close ?? null);
  const displayChange = hasRealtimePrice ? realtimeChangeAmount : change;
  const displayChangeRate = hasRealtimePrice ? realtimeChangeRate : changeRate;
  const changeColorClass = isPositive
    ? 'text-red-500'
    : isNegative
      ? 'text-blue-500'
      : 'text-zinc-500';
  const priceDomain = useMemo<[number, number]>(() => {
    const prices = renderedChartData
      .map((row) => row.close)
      .filter((value) => Number.isFinite(value) && value > 0);
    if (displayPrice != null && Number.isFinite(displayPrice) && displayPrice > 0) {
      prices.push(displayPrice);
    }
    if (prices.length === 0) {
      return [0, 1];
    }

    const sorted = [...prices].sort((left, right) => left - right);
    const rawMin = sorted[0];
    const rawMax = sorted[sorted.length - 1];

    if (rawMax <= rawMin) {
      const pad = Math.max(rawMin * 0.03, 1);
      return [Math.max(0, rawMin - pad), rawMax + pad];
    }

    if (sorted.length < 20) {
      const pad = (rawMax - rawMin) * 0.1;
      return [Math.max(0, rawMin - pad), rawMax + pad];
    }

    const qLow = sorted[Math.floor(sorted.length * 0.02)];
    const qHigh = sorted[Math.max(0, Math.ceil(sorted.length * 0.98) - 1)];

    let adjustedMin = rawMin;
    let adjustedMax = rawMax;

    if (rawMin < qLow * 0.9) {
      adjustedMin = qLow - (qLow - rawMin) * 0.3;
    }
    if (rawMax > qHigh * 1.1) {
      adjustedMax = qHigh + (rawMax - qHigh) * 0.35;
    }

    const span = Math.max(1, adjustedMax - adjustedMin);
    const pad = span * 0.08;
    return [Math.max(0, adjustedMin - pad), adjustedMax + pad];
  }, [renderedChartData, displayPrice]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!stock || !mounted) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-900/40 px-4"
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[2.5rem] border border-white/60 bg-zinc-50/80 shadow-[0_32px_64px_-12px_rgba(122,110,77,0.25)] backdrop-blur-2xl transition-all duration-500"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative flex items-center justify-between border-b border-zinc-200/50 bg-gradient-to-r from-white/95 via-white/80 to-[var(--color-oatmeal-green)]/30 px-10 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              {hasSymbolId && (
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  disabled={isBookmarkSaving}
                  className="group relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/40 shadow-sm transition-all hover:scale-110 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={isFavorite ? '관심종목에서 제거' : '관심종목에 추가'}
                >
                  <Star
                    size={20}
                    strokeWidth={2}
                    className={
                      isFavorite
                        ? 'fill-amber-400 text-amber-400'
                        : 'fill-none text-slate-300 group-hover:text-amber-400'
                    }
                  />
                </button>
              )}
              <div className="truncate text-2xl font-black tracking-tight text-slate-900">
                {stock.name}
              </div>
              <span className="rounded-lg border border-slate-200/60 bg-slate-100/50 px-2.5 py-1 text-xs font-bold text-slate-500 shadow-sm">
                {stock.code}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-4 pl-1 text-[11px] font-bold text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Building2 size={13} className="text-slate-300" />
                {symbolInfo?.sector || '업종 정보 없음'}
              </span>
              <div className="h-1 w-1 rounded-full bg-slate-200" />
              <span className="inline-flex items-center gap-1.5">
                <Clock3 size={13} className="text-slate-300" />
                종목 상세 통찰
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="group relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/80 bg-white/40 text-slate-400 shadow-sm transition-all duration-300 hover:border-white hover:bg-white hover:text-slate-900 hover:shadow-md active:scale-95"
            aria-label="종목 상세 모달 닫기"
          >
            <X size={22} className="transition-transform duration-500 group-hover:rotate-180" />
          </button>
        </div>

        {!hasSymbolId ? (
          <div className="bg-white px-6 py-20 text-center text-sm font-medium text-slate-500">
            해당 종목의 상세 차트 ID가 없어 데이터를 표시할 수 없습니다.
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col bg-transparent p-6">
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
              <section className="flex min-h-0 flex-col overflow-hidden rounded-[2rem] border border-white/50 bg-white/60 shadow-sm backdrop-blur-md">
                <div className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-6 border-b border-slate-100 bg-slate-50/40 px-6 py-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                      <BarChart3 size={14} className="text-[var(--color-oatmeal-brown)]" />
                      가격/거래량 추이
                    </div>
                    <div className="truncate text-[11px] font-medium text-slate-500">
                      {chartScope === 'backtest'
                        ? backtestRange
                          ? `백테스트 기간: ${backtestRange.from} ~ ${backtestRange.to}`
                          : '백테스트 기간을 계산하는 중...'
                        : '현재 시장 기준 최근 구간'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex rounded-xl border border-white/60 bg-white/40 p-1 backdrop-blur-md">
                      <button
                        type="button"
                        onClick={() => setChartScope('backtest')}
                        className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                          chartScope === 'backtest'
                            ? 'scale-105 bg-[var(--color-oatmeal-brown)] text-white shadow-lg'
                            : 'text-slate-500 hover:bg-white hover:text-slate-700'
                        }`}
                      >
                        백테스트 기간
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartScope('market')}
                        className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                          chartScope === 'market'
                            ? 'scale-105 bg-[var(--color-oatmeal-brown)] text-white shadow-lg'
                            : 'text-slate-500 hover:bg-white hover:text-slate-700'
                        }`}
                      >
                        현재 시장
                      </button>
                    </div>

                    <div className="inline-flex rounded-xl border border-white/60 bg-white/40 p-1 backdrop-blur-md">
                      {TIMEFRAMES.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setTimeframe(item)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                            timeframe === item
                              ? 'scale-105 bg-slate-600 text-white shadow-lg'
                              : 'text-slate-500 hover:bg-white hover:text-slate-700'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 text-xs">
                  <div className="font-semibold text-slate-500">
                    {hasRealtimePrice ? '현재가 (실시간)' : '최근 종가'}
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-base font-black tracking-tight text-slate-900">
                        {displayPrice != null ? Math.round(displayPrice).toLocaleString() : '-'}
                      </span>
                      <span className={`font-semibold ${changeColorClass}`}>
                        {hasRealtimePrice || (latest && previous)
                          ? `${isPositive ? '+' : isNegative ? '-' : ''}${Math.abs(Math.round(displayChange)).toLocaleString()} (${isPositive ? '+' : isNegative ? '-' : ''}${Math.abs(displayChangeRate).toFixed(2)}%)`
                          : '-'}
                      </span>
                    </div>
                    {chartScope === 'market' && (
                      <button
                        onClick={() =>
                          router.push(
                            `/market-data?symbolId=${stock.code}&fromBacktest=1&backtestId=${backtestId}&strategyLabel=${encodeURIComponent(strategyLabel || '')}`,
                          )
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-600 shadow-sm transition-all hover:border-[var(--color-oatmeal-brown)] hover:text-[var(--color-oatmeal-brown)] hover:shadow-md"
                      >
                        시장 데이터로 이동하기
                        <ExternalLink size={12} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="min-h-0 flex-1 p-3">
                  {isCandlesLoading ||
                  isCandlesFetching ||
                  (chartScope === 'backtest' && isBacktestRangeLoading) ? (
                    <div className="flex h-full items-center justify-center text-sm text-slate-400">
                      <Loader2
                        className="mr-2 animate-spin text-[var(--color-oatmeal-brown)]"
                        size={18}
                      />
                      차트 데이터를 불러오는 중...
                    </div>
                  ) : renderedChartData.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-slate-400">
                      표시할 차트 데이터가 없습니다.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={renderedChartData}
                        margin={{ top: 8, right: 12, left: 0, bottom: 6 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis
                          dataKey="time"
                          stroke="#94a3b8"
                          tickLine={false}
                          axisLine={false}
                          tick={{ fontSize: 11 }}
                          minTickGap={30}
                          tickFormatter={(value) => formatTickLabel(String(value), timeframe)}
                        />
                        <YAxis
                          yAxisId="price"
                          stroke="#94a3b8"
                          tickLine={false}
                          axisLine={false}
                          tick={{ fontSize: 11 }}
                          domain={priceDomain}
                          tickFormatter={(value) => Number(value).toLocaleString()}
                        />
                        <YAxis yAxisId="volume" orientation="right" hide domain={[0, 'dataMax']} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            borderColor: '#e5e7eb',
                            backgroundColor: '#ffffff',
                          }}
                          labelStyle={{ color: '#64748b', fontSize: '12px', fontWeight: 600 }}
                          formatter={(value, name) => {
                            if (name === '거래량') {
                              return [Number(value).toLocaleString(), name];
                            }
                            return [Math.round(Number(value)).toLocaleString(), name];
                          }}
                        />
                        {chartScope !== 'market' && (
                          <Bar
                            yAxisId="volume"
                            dataKey="volume"
                            name="거래량"
                            fill="#d4d4d8"
                            barSize={6}
                            radius={[3, 3, 0, 0]}
                          />
                        )}
                        {chartScope === 'market' && displayPrice != null && (
                          <ReferenceLine
                            yAxisId="price"
                            y={displayPrice}
                            stroke="#4f46e5"
                            strokeWidth={1.5}
                            strokeDasharray="5 5"
                          />
                        )}
                        <Line
                          yAxisId="price"
                          type="monotone"
                          dataKey="close"
                          name="종가"
                          stroke={
                            chartScope === 'market'
                              ? isPositive
                                ? '#ef4444'
                                : isNegative
                                  ? '#3b82f6'
                                  : '#94a3b8'
                              : 'var(--color-oatmeal-brown)'
                          }
                          strokeWidth={chartScope === 'market' ? 2.2 : 2.5}
                          dot={false}
                          activeDot={{ r: 4, strokeWidth: 0 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>

              <section className="flex min-h-0 flex-col overflow-hidden rounded-[2rem] border border-white/50 bg-white/60 shadow-sm backdrop-blur-md">
                <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/40 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setActiveFinancialView('indicators')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      activeFinancialView === 'indicators'
                        ? 'scale-105 bg-[var(--color-oatmeal-brown)] text-white shadow-lg'
                        : 'text-slate-500 hover:bg-white hover:text-slate-700'
                    }`}
                  >
                    투자지표
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFinancialView('financial')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      activeFinancialView === 'financial'
                        ? 'scale-105 bg-[var(--color-oatmeal-brown)] text-white shadow-lg'
                        : 'text-slate-500 hover:bg-white hover:text-slate-700'
                    }`}
                  >
                    재무 요약
                  </button>
                </div>
                <div className="hide-scrollbar min-h-0 flex-1 overflow-y-auto bg-slate-50/40 p-6">
                  {activeFinancialView === 'indicators' ? (
                    <InvestmentIndicators symbolId={symbolId} />
                  ) : (
                    <FinancialTab symbolId={symbolId} />
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
