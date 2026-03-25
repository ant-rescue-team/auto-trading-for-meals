'use client';

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import SymbolSummary from '@/domains/market-data/components/SymbolSummary';
import MainChart from '@/domains/market-data/components/MainChart';
import VolumeChart from '@/domains/market-data/components/VolumeChart';
import MacdChart from '@/domains/market-data/components/MacdChart';
import RsiChart from '@/domains/market-data/components/RsiChart';
import StochChart from '@/domains/market-data/components/StochChart';
import ChartXAxis from '@/domains/market-data/components/ChartXAxis';
import FinancialTableTabs from '@/domains/market-data/components/FinancialTableTabs';
import IndicesBar from '@/domains/market-data/components/IndicesBar';
import Watchlist from '@/domains/market-data/watchlist/components/Watchlist';
import ChartControlBar from '@/domains/market-data/components/ChartControlBar';
import { CustomCandle } from '@/domains/market-data/components/MainChart';
import { useCandles } from '@/domains/market-data/hooks/useCandles';
import { useRealtimePrice } from '@/domains/market-data/hooks/useRealtimePrice';
import { getSymbolById } from '@/domains/market-data/api/symbolApi';
import { useAuthStore } from '@/domains/auth/store/authStore';

const DEFAULT_SYMBOL_ID = 782;
const DEFAULT_VISIBLE_COUNT = 60;
const MIN_VISIBLE_COUNT = 20;
const MAX_VISIBLE_COUNT = 240;
const ZOOM_STEP = 10;
const BACKTEST_RETURN_STATE_KEY = 'strategy-backtest-return';

export type TimeframeType = '1D' | '1W' | '1M' | '1m';

const parseRealtimeNumber = (value: string | null | undefined): number | null => {
  if (!value) {
    return null;
  }
  const parsed = Number(value.replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : null;
};

const parseMinuteKeyFromCandleTime = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const normalized = value.replace(' ', 'T');
  const parsed = new Date(normalized);
  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  const hour = String(parsed.getHours()).padStart(2, '0');
  const minute = String(parsed.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute}`;
};

const parseMinuteKeyFromRealtime = (
  businessDate: string | null | undefined,
  tradeTime: string | null | undefined,
): string | null => {
  if (!businessDate || !tradeTime) {
    return null;
  }

  const d = businessDate.replace(/[^0-9]/g, '');
  const t = tradeTime.replace(/[^0-9]/g, '');
  if (d.length !== 8 || t.length < 4) {
    return null;
  }

  const yyyy = d.slice(0, 4);
  const mm = d.slice(4, 6);
  const dd = d.slice(6, 8);
  const hh = t.slice(0, 2).padStart(2, '0');
  const mi = t.slice(2, 4).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
};

export default function MarketDataPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center bg-[#FDFCF9] text-gray-400">
          Loading market data...
        </div>
      }
    >
      <MarketDataPageContent />
    </React.Suspense>
  );
}

function MarketDataPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const fallbackSymbolId =
    typeof user?.lastViewedSymbolId === 'number' && user.lastViewedSymbolId > 0
      ? user.lastViewedSymbolId
      : DEFAULT_SYMBOL_ID;
  const symbolIdParam = Number(searchParams.get('symbol_id') ?? searchParams.get('id'));
  const symbolId =
    Number.isFinite(symbolIdParam) && symbolIdParam > 0 ? symbolIdParam : fallbackSymbolId;
  const symbolCodeParam = searchParams.get('symbol') ?? searchParams.get('code');
  const normalizedSymbolCodeParam = symbolCodeParam?.trim().toUpperCase() ?? '';
  const { data: symbolInfo } = useQuery({
    queryKey: ['market-data-symbol-info', symbolId],
    queryFn: () => getSymbolById(symbolId),
    enabled: Number.isFinite(symbolId) && symbolId > 0,
    staleTime: 5 * 60 * 1000,
  });
  const apiSymbolCode = symbolInfo?.code?.trim().toUpperCase() ?? '';
  const resolvedSymbolCode = apiSymbolCode || normalizedSymbolCodeParam || null;
  const symbolNameParam = searchParams.get('name') ?? undefined;
  const restoreBacktestId = searchParams.get('backtestId');
  const restoreStrategyLabel = searchParams.get('strategyLabel');
  const canReturnToBacktest = searchParams.get('fromBacktest') === '1' && !!restoreBacktestId;
  const [timeframe, setTimeframe] = useState<TimeframeType>('1D');
  const {
    data: apiCandles,
    isLoading: isCandlesLoading,
    isFetching: isCandlesFetching,
  } = useCandles(symbolId, timeframe, {
    refetchIntervalMs: timeframe === '1m' ? 5000 : false,
    staleTimeMs: timeframe === '1m' ? 0 : 5 * 60 * 1000,
  });
  const { data: realtimePrice } = useRealtimePrice(resolvedSymbolCode);
  const isCandlesPending = isCandlesLoading || isCandlesFetching;
  const realtimeCurrentPrice = realtimePrice?.currentPrice ?? null;

  const allData = React.useMemo((): CustomCandle[] => {
    const baseData = ((apiCandles || []) as CustomCandle[]).map((item) => ({ ...item }));
    if (baseData.length === 0 || !realtimeCurrentPrice) {
      return baseData;
    }

    const latestPrice = parseRealtimeNumber(realtimeCurrentPrice);
    if (latestPrice === null) {
      return baseData;
    }

    const lastIdx = baseData.length - 1;
    const last = baseData[lastIdx];
    if (timeframe === '1m') {
      const realtimeMinuteKey = parseMinuteKeyFromRealtime(
        realtimePrice?.businessDate,
        realtimePrice?.tradeTime,
      );
      const lastMinuteKey = parseMinuteKeyFromCandleTime(last?.time);

      if (realtimeMinuteKey && lastMinuteKey && realtimeMinuteKey !== lastMinuteKey) {
        baseData.push({
          ...last,
          time: `${realtimeMinuteKey}:00`,
          open: latestPrice,
          high: latestPrice,
          low: latestPrice,
          close: latestPrice,
          volume: 0,
        });
        return baseData;
      }
    }

    baseData[lastIdx] = {
      ...last,
      close: latestPrice,
      high: Math.max(last.high, latestPrice),
      low: Math.min(last.low, latestPrice),
    };

    return baseData;
  }, [apiCandles, realtimeCurrentPrice, realtimePrice?.businessDate, realtimePrice?.tradeTime, timeframe]);

  const [visibleCount, setVisibleCount] = useState(DEFAULT_VISIBLE_COUNT);
  const [startIndex, setStartIndex] = useState(Math.max(0, allData.length - DEFAULT_VISIBLE_COUNT));
  const [crosshairIdx, setCrosshairIdx] = useState<number | null>(null);
  const [showVolume, setShowVolume] = useState(true);
  const [showMacd, setShowMacd] = useState(false);
  const [showRsi, setShowRsi] = useState(false);
  const [showStoch, setShowStoch] = useState(false);
  const [isWindowReady, setIsWindowReady] = useState(false);
  const startIndexRef = React.useRef(startIndex);
  const visibleCountRef = React.useRef(visibleCount);
  const previousAllDataLengthRef = React.useRef(allData.length);

  const [activeIndicators, setActiveIndicators] = useState({
    ma5: true,
    ma20: true,
    ma60: false,
    ema12: false,
    ema26: false,
    bb: false,
    vwap: false,
  });

  const toggleIndicator = (key: keyof typeof activeIndicators) => {
    setActiveIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  React.useEffect(() => {
    startIndexRef.current = startIndex;
  }, [startIndex]);

  React.useEffect(() => {
    visibleCountRef.current = visibleCount;
  }, [visibleCount]);

  React.useEffect(() => {
    setIsWindowReady(false);
    setCrosshairIdx(null);
  }, [symbolId, timeframe]);

  React.useEffect(() => {
    if (isCandlesPending) {
      return;
    }
    const candleCount = apiCandles?.length ?? 0;
    const normalizedVisibleCount = Math.max(
      MIN_VISIBLE_COUNT,
      Math.min(visibleCountRef.current, Math.max(MIN_VISIBLE_COUNT, candleCount)),
    );
    setVisibleCount(normalizedVisibleCount);
    setStartIndex(Math.max(0, candleCount - normalizedVisibleCount));
    setIsWindowReady(true);
  }, [isCandlesPending, apiCandles?.length]);

  React.useEffect(() => {
    const maxStart = Math.max(0, allData.length - visibleCount);
    setStartIndex((prev) => Math.max(0, Math.min(prev, maxStart)));
  }, [allData.length, visibleCount]);

  React.useEffect(() => {
    const prevLength = previousAllDataLengthRef.current;
    const currentLength = allData.length;
    previousAllDataLengthRef.current = currentLength;

    if (currentLength <= prevLength) {
      return;
    }

    const prevMaxStart = Math.max(0, prevLength - visibleCountRef.current);
    const wasFollowingRightEdge = startIndexRef.current >= Math.max(0, prevMaxStart - 1);
    if (!wasFollowingRightEdge) {
      return;
    }

    const nextStart = Math.max(0, currentLength - visibleCountRef.current);
    setStartIndex(nextStart);
  }, [allData.length]);

  const handlePan = (shiftDataCount: number) => {
    setStartIndex((prev) =>
      Math.max(0, Math.min(allData.length - visibleCount, prev - shiftDataCount)),
    );
  };

  const handleZoom = (deltaY: number, _anchorIndex: number) => {
    if (allData.length === 0) {
      return;
    }

    const currentVisibleCount = visibleCountRef.current;
    const maxVisibleByData = Math.max(
      MIN_VISIBLE_COUNT,
      Math.min(MAX_VISIBLE_COUNT, allData.length),
    );
    const nextVisibleCount = Math.max(
      MIN_VISIBLE_COUNT,
      Math.min(maxVisibleByData, currentVisibleCount + (deltaY < 0 ? -ZOOM_STEP : ZOOM_STEP)),
    );

    if (nextVisibleCount === currentVisibleCount) {
      return;
    }

    const currentStart = startIndexRef.current;
    const rightEdgeIndex = Math.max(
      0,
      Math.min(allData.length - 1, currentStart + currentVisibleCount - 1),
    );
    const targetStart = rightEdgeIndex - Math.max(0, nextVisibleCount - 1);
    const maxStart = Math.max(0, allData.length - nextVisibleCount);
    const clampedStart = Math.max(0, Math.min(maxStart, targetStart));

    setVisibleCount(nextVisibleCount);
    setStartIndex(clampedStart);
  };

  const chartContainerRef = React.useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  React.useEffect(() => {
    if (!canReturnToBacktest || !restoreBacktestId || typeof window === 'undefined') {
      return;
    }
    window.sessionStorage.setItem(
      BACKTEST_RETURN_STATE_KEY,
      JSON.stringify({
        restoreFrom: 'market-data-backtest',
        restoreBacktestId,
        restoreStrategyLabel: restoreStrategyLabel ?? null,
      }),
    );
  }, [canReturnToBacktest, restoreBacktestId, restoreStrategyLabel]);

  const handleReturnToBacktest = React.useCallback(() => {
    if (!restoreBacktestId) {
      router.push('/strategy');
      return;
    }

    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(
        BACKTEST_RETURN_STATE_KEY,
        JSON.stringify({
          restoreFrom: 'market-data-backtest',
          restoreBacktestId,
          restoreStrategyLabel: restoreStrategyLabel ?? null,
        }),
      );
    }

    const restoreQuery = new URLSearchParams({
      restoreFrom: 'market-data-backtest',
      restoreBacktestId,
    });

    if (restoreStrategyLabel) {
      restoreQuery.set('restoreStrategyLabel', restoreStrategyLabel);
    }

    router.push(`/strategy?${restoreQuery.toString()}`);
  }, [restoreBacktestId, restoreStrategyLabel, router]);

  React.useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      chartContainerRef.current?.requestFullscreen().catch((err) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const controlBar = (
    <ChartControlBar
      isFullscreen={isFullscreen}
      compact={!isFullscreen}
      selectedTimeframe={timeframe}
      onTimeframeChange={setTimeframe}
      onToggleFullscreen={handleToggleFullscreen}
      showVolume={showVolume}
      onToggleVolume={() => setShowVolume(!showVolume)}
      showMacd={showMacd}
      onToggleMacd={() => setShowMacd(!showMacd)}
      showRsi={showRsi}
      onToggleRsi={() => setShowRsi(!showRsi)}
      showStoch={showStoch}
      onToggleStoch={() => setShowStoch(!showStoch)}
      activeIndicators={activeIndicators}
      onToggleIndicator={toggleIndicator}
    />
  );

  const chartSurfaceClassName = isFullscreen
    ? 'market-fullscreen-surface relative flex min-h-[580px] flex-1 w-full flex-col bg-[#FDFCF9]'
    : 'market-fullscreen-surface relative flex min-h-[450px] w-full shrink-0 flex-col bg-[#FDFCF9]';

  const mainChartPanelClassName = isFullscreen
    ? 'flex min-h-[220px] w-full flex-1'
    : 'flex h-[420px] w-full shrink-0';
  const visibleDataForScale = React.useMemo(() => {
    const safeStart = Math.max(0, Math.min(startIndex, Math.max(0, allData.length - visibleCount)));
    return allData.slice(safeStart, safeStart + visibleCount);
  }, [allData, startIndex, visibleCount]);
  const isYAxisReady = React.useMemo(() => {
    if (visibleDataForScale.length === 0) {
      return false;
    }
    const lows = visibleDataForScale.map((d) => d.low);
    const highs = visibleDataForScale.map((d) => d.high);
    const min = Math.min(...lows);
    const max = Math.max(...highs);
    return Number.isFinite(min) && Number.isFinite(max);
  }, [visibleDataForScale]);
  const isChartPending =
    isCandlesPending || !isWindowReady || (allData.length > 0 && !isYAxisReady);

  return (
    <div className="flex flex-col bg-[#FDFCF9]" style={{ height: 'calc(100vh - 3.5rem)' }}>
      {!isFullscreen && (
        <div className="border-b border-gray-200 bg-white px-4 py-2">
          {controlBar}
          {canReturnToBacktest && (
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={handleReturnToBacktest}
                className="rounded-lg bg-[var(--color-oatmeal-brown)] px-4 py-1.5 text-xs font-bold text-white transition-all hover:bg-[#6b5f42] active:scale-95"
              >
                ← 전략으로 돌아가기
              </button>
            </div>
          )}
        </div>
      )}
      <main className="flex flex-1 overflow-hidden">
        <section className="flex min-h-0 flex-1 flex-col overflow-y-auto border-r border-gray-200 bg-white">
          <React.Suspense fallback={<div className="h-[200px] w-full animate-pulse bg-gray-100" />}>
            <SymbolSummary
              symbolId={symbolId}
              symbolCode={resolvedSymbolCode ?? undefined}
              symbolName={symbolNameParam}
              show52w={!isChartPending}
            />
          </React.Suspense>

          <div ref={chartContainerRef} className={chartSurfaceClassName}>
            {isFullscreen && controlBar}
            {isChartPending ? (
              <div
                className={`${mainChartPanelClassName} flex-col items-center justify-center gap-2 text-gray-500`}
              >
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600" />
                <span className="text-sm font-medium">데이터/차트 계산 중...</span>
              </div>
            ) : allData.length === 0 ? (
              <div
                className={`${mainChartPanelClassName} items-center justify-center text-gray-400`}
              >
                No candle data for this timeframe.
              </div>
            ) : (
              <>
                <div className={mainChartPanelClassName}>
                  <MainChart
                    timeframe={timeframe}
                    allData={allData}
                    visibleCount={visibleCount}
                    startIndex={startIndex}
                    onPan={handlePan}
                    onZoom={handleZoom}
                    crosshairIdx={crosshairIdx}
                    onCrosshairChange={setCrosshairIdx}
                    activeIndicators={activeIndicators}
                    onToggleIndicator={toggleIndicator}
                  />
                </div>
                {!isFullscreen && (
                  <div className="flex h-[30px] w-full shrink-0 border-t border-gray-200">
                    <ChartXAxis
                      timeframe={timeframe}
                      allData={allData}
                      visibleCount={visibleCount}
                      startIndex={startIndex}
                      crosshairIdx={crosshairIdx}
                      onCrosshairChange={setCrosshairIdx}
                      onPan={handlePan}
                    />
                  </div>
                )}
                {showVolume && (
                  <div className="flex h-[120px] w-full shrink-0 border-t border-gray-200">
                    <VolumeChart
                      timeframe={timeframe}
                      allData={allData}
                      visibleCount={visibleCount}
                      startIndex={startIndex}
                      onPan={handlePan}
                      crosshairIdx={crosshairIdx}
                      onCrosshairChange={setCrosshairIdx}
                      onClose={() => setShowVolume(false)}
                    />
                  </div>
                )}
                {showRsi && (
                  <div className="flex h-[120px] w-full shrink-0 border-t border-gray-200">
                    <RsiChart
                      timeframe={timeframe}
                      allData={allData}
                      visibleCount={visibleCount}
                      startIndex={startIndex}
                      onPan={handlePan}
                      crosshairIdx={crosshairIdx}
                      onCrosshairChange={setCrosshairIdx}
                      onClose={() => setShowRsi(false)}
                    />
                  </div>
                )}
                {showMacd && (
                  <div className="flex h-[120px] w-full shrink-0 border-t border-gray-200">
                    <MacdChart
                      timeframe={timeframe}
                      allData={allData}
                      visibleCount={visibleCount}
                      startIndex={startIndex}
                      onPan={handlePan}
                      crosshairIdx={crosshairIdx}
                      onCrosshairChange={setCrosshairIdx}
                      onClose={() => setShowMacd(false)}
                    />
                  </div>
                )}
                {showStoch && (
                  <div className="flex h-[120px] w-full shrink-0 border-t border-gray-200">
                    <StochChart
                      timeframe={timeframe}
                      allData={allData}
                      visibleCount={visibleCount}
                      startIndex={startIndex}
                      onPan={handlePan}
                      crosshairIdx={crosshairIdx}
                      onCrosshairChange={setCrosshairIdx}
                      onClose={() => setShowStoch(false)}
                    />
                  </div>
                )}
                {isFullscreen && (
                  <div className="flex h-[30px] w-full shrink-0 border-t border-gray-200">
                    <ChartXAxis
                      timeframe={timeframe}
                      allData={allData}
                      visibleCount={visibleCount}
                      startIndex={startIndex}
                      crosshairIdx={crosshairIdx}
                      onCrosshairChange={setCrosshairIdx}
                      onPan={handlePan}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <FinancialTableTabs symbolId={symbolId} />
        </section>

        <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-gray-200 bg-gray-50">
          <IndicesBar />
          <Watchlist />
        </aside>
      </main>
    </div>
  );
}
