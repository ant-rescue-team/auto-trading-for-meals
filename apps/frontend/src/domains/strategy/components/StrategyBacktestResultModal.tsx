import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  fetchStrategyBacktestEvents,
  fetchStrategyBacktestOverview,
  fetchStrategyBacktestReturns,
  StrategyBacktestEventsResult,
  StrategyBacktestOverviewResult,
  StrategyBacktestReturnsResult,
} from '@/domains/strategy/api/strategyBacktestApi';

import { BacktestOverview } from './BacktestResult/BacktestOverview';
import { BacktestReturnsChart } from './BacktestResult/BacktestReturnsChart';
import { BacktestEventLog } from './BacktestResult/BacktestEventLog';
import { BacktestCompositionPie } from './BacktestResult/BacktestCompositionPie';

type ResultTab = 'overview' | 'returns' | 'composition';
const TERMINAL_BACKTEST_STATUSES = new Set(['COMPLETED', 'FAILED']);

type StrategyBacktestResultModalProps = {
  isOpen: boolean;
  backtestId: string | null;
  strategyLabel?: string | null;
  timing?: {
    startedAt: string | null;
    finishedAt: string | null;
    elapsedMs: number | null;
  } | null;
  onClose: () => void;
};

type StrategyBacktestResultModalContentProps = {
  backtestId: string;
  strategyLabel?: string | null;
  timing?: {
    startedAt: string | null;
    finishedAt: string | null;
    elapsedMs: number | null;
  } | null;
  onClose: () => void;
};

const formatElapsed = (elapsedMs: number | null | undefined): string => {
  if (elapsedMs == null || elapsedMs < 0) return '-';
  if (elapsedMs < 1000) return `${elapsedMs}ms`;
  return `${(elapsedMs / 1000).toFixed(2)}s`;
};

function StrategyBacktestResultModalContent({
  backtestId,
  strategyLabel,
  timing,
  onClose,
}: StrategyBacktestResultModalContentProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');
  const [compositionView, setCompositionView] = useState<'pie' | 'bar'>('pie');
  const [overview, setOverview] = useState<StrategyBacktestOverviewResult | null>(null);
  const [returnsData, setReturnsData] = useState<StrategyBacktestReturnsResult | null>(null);
  const [eventsData, setEventsData] = useState<StrategyBacktestEventsResult | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [returnsError, setReturnsError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const loadOverview = async () => {
      try {
        const data = await fetchStrategyBacktestOverview(backtestId);
        if (cancelled) return;
        setOverview(data);
        setOverviewError(null);
        const status = (data.status ?? '').toUpperCase();
        if (!TERMINAL_BACKTEST_STATUSES.has(status)) {
          timer = setTimeout(() => {
            void loadOverview();
          }, 2000);
        }
      } catch {
        if (cancelled) return;
        setOverviewError('백테스트 개요를 불러오지 못했습니다.');
      }
    };

    void loadOverview();
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [backtestId]);

  useEffect(() => {
    if (activeTab !== 'returns' || returnsData || returnsError) return;
    const status = (overview?.status ?? '').toUpperCase();
    if (!TERMINAL_BACKTEST_STATUSES.has(status)) return;

    let cancelled = false;
    void fetchStrategyBacktestReturns(backtestId)
      .then((data) => {
        if (cancelled) return;
        setReturnsData(data);
        setReturnsError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setReturnsError('수익률 시계열을 불러오지 못했습니다.');
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, backtestId, returnsData, returnsError, overview?.status]);

  useEffect(() => {
    if (activeTab !== 'composition' || eventsData || eventsError) return;
    const status = (overview?.status ?? '').toUpperCase();
    if (!TERMINAL_BACKTEST_STATUSES.has(status)) return;

    let cancelled = false;
    void fetchStrategyBacktestEvents(backtestId)
      .then((data) => {
        if (cancelled) return;
        setEventsData(data);
        setEventsError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setEventsError('이벤트별 보유 종목을 불러오지 못했습니다.');
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, backtestId, eventsData, eventsError, overview?.status]);

  const overviewLoading = !overview && !overviewError;
  const status = (overview?.status ?? '').toUpperCase();
  const isBacktestRunning = status !== '' && !TERMINAL_BACKTEST_STATUSES.has(status);
  const returnsLoading = activeTab === 'returns' && !returnsData && !returnsError;
  const eventsLoading = activeTab === 'composition' && !eventsData && !eventsError;

  const renderBody = () => {
    if (activeTab === 'overview') {
      return <BacktestOverview loading={overviewLoading} error={overviewError} data={overview} />;
    }
    if (activeTab === 'returns') {
      return (
        <BacktestReturnsChart loading={returnsLoading} error={returnsError} data={returnsData} />
      );
    }
    if (activeTab === 'composition') {
      return (
        <div className="flex h-full w-full flex-col">
          <div className="mb-2 flex justify-end px-2">
            <div className="inline-flex rounded-xl border border-white/50 bg-white/40 p-1 backdrop-blur-md">
              <button
                onClick={() => setCompositionView('pie')}
                className={`rounded-lg px-4 py-1.5 text-sm font-bold transition-all ${compositionView === 'pie' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                포트폴리오 비중 (파이)
              </button>
              <button
                onClick={() => setCompositionView('bar')}
                className={`rounded-lg px-4 py-1.5 text-sm font-bold transition-all ${compositionView === 'bar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                일별 거래 로그 (막대)
              </button>
            </div>
          </div>
          <div className="flex-1">
            {compositionView === 'pie' ? (
              <BacktestCompositionPie
                loading={eventsLoading}
                error={eventsError}
                data={eventsData}
              />
            ) : (
              <BacktestEventLog loading={eventsLoading} error={eventsError} data={eventsData} />
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-900/40 px-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/60 bg-transparent shadow-2xl backdrop-blur-sm">
        <div className="flex items-center justify-between bg-white px-8 py-4">
          <div>
            <div className="text-lg font-black tracking-tight text-slate-900">백테스트 결과</div>
            {strategyLabel && (
              <div className="mt-0.5 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                {strategyLabel}
              </div>
            )}
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden border-l border-slate-200 pl-4 text-right sm:block">
              <div className="text-[10px] leading-tight font-bold tracking-widest text-slate-400 uppercase">
                Total Duration
              </div>
              <div className="font-mono text-sm font-black tracking-tighter text-slate-900">
                {formatElapsed(timing?.elapsedMs)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="group rounded-2xl border border-white/60 bg-white/50 p-3 text-slate-500 shadow-sm transition-all hover:border-white hover:bg-white hover:text-slate-900"
            >
              <X size={20} className="transition-transform duration-300 group-hover:rotate-90" />
            </button>
          </div>
        </div>

        <div className="relative z-10 flex min-h-[64px] items-center gap-2 border-b border-white/60 bg-zinc-200/30 px-6 py-4 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`rounded-2xl px-5 py-2 text-base font-bold transition-all duration-300 ${
              activeTab === 'overview'
                ? 'scale-105 bg-[var(--color-oatmeal-brown)] text-white shadow-lg'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
            }`}
          >
            성과 개요
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('returns')}
            className={`rounded-2xl px-5 py-2 text-base font-bold transition-all duration-300 ${
              activeTab === 'returns'
                ? 'scale-105 bg-[var(--color-oatmeal-brown)] text-white shadow-lg'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
            }`}
          >
            수익률 추이
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('composition')}
            className={`rounded-2xl px-5 py-2 text-base font-bold transition-all duration-300 ${
              activeTab === 'composition'
                ? 'scale-105 bg-[var(--color-oatmeal-brown)] text-white shadow-lg'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
            }`}
          >
            포트폴리오 구성
          </button>
        </div>

        <div
          className={`bg-transparent p-4 ${
            activeTab === 'returns' ? 'overflow-hidden' : 'hide-scrollbar overflow-y-auto'
          }`}
        >
          {isBacktestRunning && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-700">
              백테스트 실행 중입니다. 완료되면 결과가 자동으로 갱신됩니다.
            </div>
          )}
          {renderBody()}
        </div>
      </div>
    </div>
  );
}

export function StrategyBacktestResultModal({
  isOpen,
  backtestId,
  strategyLabel,
  timing,
  onClose,
}: StrategyBacktestResultModalProps) {
  if (!isOpen || !backtestId) {
    return null;
  }

  return (
    <StrategyBacktestResultModalContent
      key={backtestId}
      backtestId={backtestId}
      strategyLabel={strategyLabel}
      timing={timing}
      onClose={onClose}
    />
  );
}
