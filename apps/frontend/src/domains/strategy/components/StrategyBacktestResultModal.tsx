import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Loader2, Timer, X } from 'lucide-react';
import {
  fetchStrategyBacktestEvents,
  fetchStrategyBacktestOverview,
  fetchStrategyBacktestReturns,
  StrategyBacktestEventsResult,
  StrategyBacktestOverviewResult,
  StrategyBacktestProgressResult,
  StrategyBacktestReturnsResult,
  getStrategyBacktestProgressSseUrl,
} from '@/domains/strategy/api/strategyBacktestApi';
import { BacktestRunParams } from '@/domains/strategy/contracts/strategyContract';

import { BacktestOverview } from './BacktestResult/BacktestOverview';
import { BacktestReturnsChart } from './BacktestResult/BacktestReturnsChart';
import { BacktestEventLog } from './BacktestResult/BacktestEventLog';
import { BacktestCompositionPie } from './BacktestResult/BacktestCompositionPie';

type ResultTab = 'overview' | 'returns' | 'composition';
const TERMINAL_BACKTEST_STATUSES = new Set([
  'COMPLETED',
  'SUCCESS',
  'SUCCEEDED',
  'PREPARED',
  'FAILED',
  'CANCELED',
  'CANCELLED',
]);
const FAILED_BACKTEST_STATUSES = new Set(['FAILED', 'CANCELED', 'CANCELLED']);

type StrategyBacktestResultModalProps = {
  isOpen: boolean;
  backtestId: string | null;
  strategyLabel?: string | null;
  dateRange?: {
    startDate: string | null;
    endDate: string | null;
  } | null;
  timing?: {
    startedAt: string | null;
    finishedAt: string | null;
    elapsedMs: number | null;
  } | null;
  params?: BacktestRunParams | null;
  onClose: () => void;
};

type StrategyBacktestResultModalContentProps = {
  backtestId: string;
  strategyLabel?: string | null;
  dateRange?: {
    startDate: string | null;
    endDate: string | null;
  } | null;
  timing?: {
    startedAt: string | null;
    finishedAt: string | null;
    elapsedMs: number | null;
  } | null;
  params?: BacktestRunParams | null;
  onClose: () => void;
};

const formatElapsed = (elapsedMs: number | null | undefined): string => {
  if (elapsedMs == null || elapsedMs < 0) return '-';
  if (elapsedMs < 1000) return `${elapsedMs}ms`;
  return `${(elapsedMs / 1000).toFixed(2)}s`;
};

const OVERVIEW_POLL_INTERVAL_MS = 1200;
const OVERVIEW_MAX_POLL_ATTEMPTS = 100;
const TAB_POLL_INTERVAL_MS = 1200;
const TAB_MAX_POLL_ATTEMPTS = 100;

const isOverviewReady = (data: StrategyBacktestOverviewResult | null | undefined): boolean => {
  return Boolean(data?.summary);
};
const clampPercent = (value: number): number => Math.max(0, Math.min(100, Math.floor(value)));

function StrategyBacktestResultModalContent({
  backtestId,
  strategyLabel,
  dateRange,
  timing,
  params,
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
  const [liveStatus, setLiveStatus] = useState<string>('');
  const [liveProgress, setLiveProgress] = useState<StrategyBacktestProgressResult | null>(null);
  const [overviewPollAttempt, setOverviewPollAttempt] = useState(0);
  const [lastOverviewPingAt, setLastOverviewPingAt] = useState<number | null>(null);

  const getCalculatedPeriod = () => {
    if (dateRange?.startDate && dateRange?.endDate) {
      return `${dateRange.startDate} ~ ${dateRange.endDate}`;
    }

    // 1. Try params (most reliable for just-run backtests)
    if (params?.startDate) {
      const start = params.startDate;
      let end = '오늘';
      if (params.backtestRangeMode === 'ONE_YEAR') {
        const startDate = new Date(start);
        const endDate = new Date(startDate);
        endDate.setFullYear(startDate.getFullYear() + 1);
        const today = new Date();
        const finalEnd = endDate > today ? today : endDate;
        end = finalEnd.toISOString().split('T')[0];
      }
      return `${start} ~ ${end}`;
    }

    // 2. Try returnsData (polled data fallback)
    if (returnsData?.returns && returnsData.returns.length > 0) {
      return `${returnsData.returns[0].date} ~ ${returnsData.returns[returnsData.returns.length - 1].date}`;
    }

    return '-';
  };

  useEffect(() => {
    let eventSource: EventSource | null = null;

    setTimeout(() => {
      setLiveProgress(null);
    }, 0);

    const consumeProgress = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as StrategyBacktestProgressResult;
        if (!payload || payload.backtestId !== backtestId) return;
        setLiveProgress(payload);
        if (payload.status) {
          setLiveStatus(payload.status.toUpperCase());
        }
      } catch {
        // no-op
      }
    };

    eventSource = new EventSource(getStrategyBacktestProgressSseUrl(backtestId), {
      withCredentials: true,
    });
    eventSource.addEventListener('progress', consumeProgress as EventListener);
    eventSource.onerror = () => {
      // Keep overview polling fallback when SSE connection is unstable.
    };

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [backtestId]);

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    setTimeout(() => {
      setOverview(null);
      setOverviewError(null);
      setReturnsData(null);
      setReturnsError(null);
      setEventsData(null);
      setEventsError(null);
      setLiveStatus('');
      setLiveProgress(null);
      setOverviewPollAttempt(0);
      setLastOverviewPingAt(null);
    }, 0);

    const fetchOverviewWithPolling = async () => {
      const currentAttempt = attempts + 1;
      setOverviewPollAttempt(currentAttempt);
      try {
        const data = await fetchStrategyBacktestOverview(backtestId);
        if (cancelled) return;

        const status = (data.status ?? '').toUpperCase();
        setLiveStatus(status || 'RUNNING');
        setLastOverviewPingAt(Date.now());

        if (isOverviewReady(data)) {
          setOverview(data);
          setOverviewError(null);
          return;
        }

        if (FAILED_BACKTEST_STATUSES.has(status)) {
          setOverview(data);
          setOverviewError('백테스트가 실패하여 성과 요약을 생성하지 못했습니다.');
          return;
        }

        attempts = currentAttempt;
        if (attempts >= OVERVIEW_MAX_POLL_ATTEMPTS) {
          setOverview(data);
          setOverviewError('백테스트 요약 반영이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.');
          return;
        }

        timeoutId = setTimeout(() => {
          void fetchOverviewWithPolling();
        }, OVERVIEW_POLL_INTERVAL_MS);
      } catch {
        if (cancelled) return;

        setLastOverviewPingAt(Date.now());
        attempts = currentAttempt;
        if (attempts >= OVERVIEW_MAX_POLL_ATTEMPTS) {
          setOverview(null);
          setOverviewError('백테스트 개요를 불러오지 못했습니다.');
          return;
        }

        timeoutId = setTimeout(() => {
          void fetchOverviewWithPolling();
        }, OVERVIEW_POLL_INTERVAL_MS);
      }
    };

    void fetchOverviewWithPolling();

    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [backtestId]);

  useEffect(() => {
    if (returnsData || returnsError) return;

    const status = (overview?.status ?? '').toUpperCase();
    if (!TERMINAL_BACKTEST_STATUSES.has(status)) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const fetchReturnsWithPolling = async () => {
      try {
        if (FAILED_BACKTEST_STATUSES.has(status)) {
          setReturnsData({ returns: [] });
          setReturnsError('백테스트가 실패하여 수익률 데이터를 생성하지 못했습니다.');
          return;
        }

        const data = await fetchStrategyBacktestReturns(backtestId);
        if (cancelled) return;

        if (data && Array.isArray(data.returns)) {
          const canFinalizeEmpty =
            isOverviewReady(overview) ||
            (TERMINAL_BACKTEST_STATUSES.has(status) && !FAILED_BACKTEST_STATUSES.has(status));
          if (data.returns.length > 0 || canFinalizeEmpty) {
            setReturnsData(data);
            setReturnsError(data.returns.length === 0 ? '수익률 데이터가 없습니다.' : null);
            return;
          }
        }

        attempts += 1;
        if (attempts >= TAB_MAX_POLL_ATTEMPTS) {
          setReturnsData(data && Array.isArray(data.returns) ? data : { returns: [] });
          if (data && Array.isArray(data.returns) && data.returns.length === 0) {
            setReturnsError('수익률 데이터가 없습니다.');
          } else {
            setReturnsError('수익률 데이터가 아직 준비되지 않았습니다.');
          }
          return;
        }

        setReturnsError(null);
        timeoutId = setTimeout(() => {
          void fetchReturnsWithPolling();
        }, TAB_POLL_INTERVAL_MS);
      } catch {
        if (cancelled) return;

        attempts += 1;
        if (attempts >= TAB_MAX_POLL_ATTEMPTS) {
          setReturnsError('수익률 시계열을 불러오지 못했습니다.');
          return;
        }

        timeoutId = setTimeout(() => {
          void fetchReturnsWithPolling();
        }, TAB_POLL_INTERVAL_MS);
      }
    };

    void fetchReturnsWithPolling();

    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [backtestId, returnsData, returnsError, overview]);

  useEffect(() => {
    if (eventsData || eventsError) return;

    const status = (overview?.status ?? '').toUpperCase();
    if (!TERMINAL_BACKTEST_STATUSES.has(status)) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const fetchEventsWithPolling = async () => {
      try {
        if (FAILED_BACKTEST_STATUSES.has(status)) {
          setEventsData({ events: [] });
          setEventsError('백테스트가 실패하여 포트폴리오 구성 데이터를 생성하지 못했습니다.');
          return;
        }

        const data = await fetchStrategyBacktestEvents(backtestId);
        if (cancelled) return;

        if (data && Array.isArray(data.events)) {
          const canFinalizeEmpty =
            isOverviewReady(overview) ||
            (TERMINAL_BACKTEST_STATUSES.has(status) && !FAILED_BACKTEST_STATUSES.has(status));
          if (data.events.length > 0 || canFinalizeEmpty) {
            setEventsData(data);
            setEventsError(data.events.length === 0 ? '포트폴리오 구성 이벤트가 없습니다.' : null);
            return;
          }
        }

        attempts += 1;
        if (attempts >= TAB_MAX_POLL_ATTEMPTS) {
          setEventsData(data && Array.isArray(data.events) ? data : { events: [] });
          if (data && Array.isArray(data.events) && data.events.length === 0) {
            setEventsError('포트폴리오 구성 이벤트가 없습니다.');
          } else {
            setEventsError('포트폴리오 구성 데이터가 아직 준비되지 않았습니다.');
          }
          return;
        }

        setEventsError(null);
        timeoutId = setTimeout(() => {
          void fetchEventsWithPolling();
        }, TAB_POLL_INTERVAL_MS);
      } catch {
        if (cancelled) return;

        attempts += 1;
        if (attempts >= TAB_MAX_POLL_ATTEMPTS) {
          setEventsError('이벤트별 보유 종목을 불러오지 못했습니다.');
          return;
        }

        timeoutId = setTimeout(() => {
          void fetchEventsWithPolling();
        }, TAB_POLL_INTERVAL_MS);
      }
    };

    void fetchEventsWithPolling();

    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [backtestId, eventsData, eventsError, overview]);

  const overviewLoading = !overview && !overviewError;
  const status = (liveProgress?.status ?? overview?.status ?? liveStatus ?? '').toUpperCase();
  const isOverviewDone = isOverviewReady(overview);
  const isBacktestFailed = FAILED_BACKTEST_STATUSES.has(status);
  const isBacktestRunning = !isOverviewDone && !isBacktestFailed;
  const returnsLoading = activeTab === 'returns' && !returnsData && !returnsError;
  const eventsLoading = activeTab === 'composition' && !eventsData && !eventsError;
  const hasSseProgress = liveProgress?.progressPercent != null;
  const progressPercent = (() => {
    if (hasSseProgress) return clampPercent(liveProgress?.progressPercent ?? 0);
    if (isOverviewDone) return 100;
    if (isBacktestFailed) return 100;
    if (
      status === 'QUEUED' ||
      status === 'PENDING' ||
      status === 'REQUESTED' ||
      status === 'RECEIVED'
    )
      return 20;
    if (status === 'RUNNING' || status === 'PROCESSING' || status === 'IN_PROGRESS') return 55;
    if (status === 'COMPLETED' || status === 'SUCCESS' || status === 'SUCCEEDED') return 85;
    return Math.min(90, 10 + Math.floor((overviewPollAttempt / OVERVIEW_MAX_POLL_ATTEMPTS) * 70));
  })();
  const progressText = (() => {
    if (liveProgress?.message?.trim()) return liveProgress.message;
    if (isOverviewDone) return '결과 준비 완료';
    if (isBacktestFailed) return '백테스트 실패';
    if (
      status === 'QUEUED' ||
      status === 'PENDING' ||
      status === 'REQUESTED' ||
      status === 'RECEIVED'
    )
      return '요청 접수';
    if (status === 'RUNNING' || status === 'PROCESSING' || status === 'IN_PROGRESS')
      return '백테스트 계산 중';
    if (status === 'COMPLETED' || status === 'SUCCESS' || status === 'SUCCEEDED')
      return '결과 집계 중';
    return '결과 준비 중';
  })();
  const progressDetailText = (() => {
    const processed = liveProgress?.processedTradingDays;
    const total = liveProgress?.totalTradingDays;
    const currentDate = liveProgress?.currentDate;
    if (typeof processed === 'number' && typeof total === 'number' && total > 0) {
      return `기준일 ${currentDate ?? '-'} · 거래일 ${processed}/${total}`;
    }
    return `폴링 ${overviewPollAttempt}/${OVERVIEW_MAX_POLL_ATTEMPTS}${lastOverviewPingAt ? ` · 최근 갱신 ${new Date(lastOverviewPingAt).toLocaleTimeString('ko-KR')}` : ''}`;
  })();

  const renderBody = () => {
    if (activeTab === 'overview') {
      return (
        <BacktestOverview
          loading={overviewLoading}
          error={overviewError}
          data={overview}
          returnsData={returnsData}
          eventsData={eventsData}
          backtestId={backtestId}
          strategyLabel={strategyLabel}
        />
      );
    }
    if (activeTab === 'returns') {
      return (
        <BacktestReturnsChart loading={returnsLoading} error={returnsError} data={returnsData} />
      );
    }
    if (activeTab === 'composition') {
      return (
        <div className="flex min-h-0 flex-1 flex-col pb-2">
          <div className="mt-1 mb-1.5 flex justify-end px-2">
            <div className="relative inline-flex rounded-xl border border-white/50 bg-white/40 p-1 backdrop-blur-md">
              {/* Sliding Background */}
              <div
                className="absolute inset-y-1 h-[calc(100%-8px)] w-[calc(50%-4px)] rounded-lg shadow-sm transition-all duration-300 ease-out"
                style={{
                  left: compositionView === 'pie' ? '4px' : 'calc(50%)',
                  backgroundColor:
                    compositionView === 'pie' ? 'var(--color-oatmeal-brown)' : '#334155',
                }}
              />
              <button
                onClick={() => setCompositionView('pie')}
                className={`relative z-10 w-44 rounded-lg py-1.5 text-sm font-bold transition-colors duration-300 ${
                  compositionView === 'pie' ? 'text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                포트폴리오 비중 (파이)
              </button>
              <button
                onClick={() => setCompositionView('bar')}
                className={`relative z-10 w-44 rounded-lg py-1.5 text-sm font-bold transition-colors duration-300 ${
                  compositionView === 'bar' ? 'text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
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

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-900/40 px-4">
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[2.5rem] border border-white/60 bg-zinc-50/80 shadow-[0_32px_64px_-12px_rgba(122,110,77,0.25)] backdrop-blur-2xl transition-all duration-500">
        <div className="relative flex items-center justify-between border-b border-zinc-200/50 bg-gradient-to-r from-white/95 via-white/80 to-[var(--color-oatmeal-green)]/30 px-10 py-5">
          <div className="relative">
            <div className="flex items-center gap-3">
              <div className="h-2 w-2 rounded-full bg-[var(--color-oatmeal-brown)]" />
              <div className="text-xl font-black tracking-tight text-slate-900">백테스트 결과</div>
            </div>
            {strategyLabel && (
              <div className="mt-1 flex items-center gap-2 pl-5">
                <div className="h-[1px] w-4 bg-slate-300" />
                <div className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
                  {strategyLabel}
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-8 pr-4">
              {/* Period */}
              <div className="flex h-8 items-center gap-2 border-l border-zinc-200/80 pl-6">
                <Calendar size={14} className="text-zinc-400" />
                <div className="flex flex-col">
                  <span className="mb-0.5 text-[9px] leading-none font-bold tracking-wider text-zinc-400 uppercase">
                    기간
                  </span>
                  <span className="font-mono text-xs leading-none font-bold tracking-tight text-zinc-700">
                    {getCalculatedPeriod()}
                  </span>
                </div>
              </div>

              {/* Duration */}
              <div className="flex h-8 items-center gap-2 border-l border-zinc-200/80 pl-6">
                <Timer size={14} className="text-zinc-400" />
                <div className="flex flex-col">
                  <span className="mb-0.5 text-[9px] leading-none font-bold tracking-wider text-zinc-400 uppercase">
                    소요시간
                  </span>
                  <span className="font-mono text-xs leading-none font-bold tracking-tight text-[var(--color-oatmeal-brown)]">
                    {formatElapsed(timing?.elapsedMs)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="group relative flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-400 transition-all duration-300 hover:border-zinc-300 hover:text-zinc-900 active:scale-95"
            >
              <X size={20} className="transition-transform duration-500 group-hover:rotate-90" />
            </button>
          </div>
        </div>

        <div className="relative flex min-h-[72px] items-center gap-3 border-b border-zinc-200/30 bg-zinc-100/20 px-8 py-3 backdrop-blur-md">
          <nav className="flex items-center gap-2">
            {[
              { id: 'overview', label: '성과 개요' },
              { id: 'returns', label: '수익률 추이' },
              { id: 'composition', label: '포트폴리오 구성' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ResultTab)}
                className={`group relative px-6 py-2.5 text-base font-black tracking-tight transition-colors duration-200 ${
                  activeTab === tab.id
                    ? 'text-[var(--color-oatmeal-brown)]'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <span className="relative z-10">{tab.label}</span>
                {activeTab === tab.id && (
                  <div className="absolute inset-0 rounded-xl bg-[var(--color-oatmeal-green)]/40 shadow-[inset_0_0_12px_rgba(255,255,255,0.5)]" />
                )}
                {activeTab === tab.id && (
                  <div className="absolute -bottom-[3px] left-1/2 h-1 w-5 -translate-x-1/2 rounded-full bg-[var(--color-oatmeal-brown)]" />
                )}
              </button>
            ))}
          </nav>
        </div>

        <div
          className={`flex min-h-0 flex-1 flex-col bg-transparent px-8 ${
            activeTab === 'composition' ? 'pt-1 pb-6' : 'py-6'
          } ${
            activeTab === 'returns' || (activeTab === 'composition' && compositionView === 'pie')
              ? 'overflow-hidden'
              : 'hide-scrollbar overflow-y-auto'
          }`}
        >
          {isBacktestRunning && !overviewError && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Loader2 size={14} className="animate-spin" />
                  <span>{progressText}</span>
                </div>
                <span className="font-mono text-[11px]">{progressPercent}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-amber-700/90">
                <span>상태: {status || 'POLLING'}</span>
                <span>{progressDetailText}</span>
              </div>
            </div>
          )}
          {renderBody()}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function StrategyBacktestResultModal({
  isOpen,
  backtestId,
  strategyLabel,
  dateRange,
  timing,
  params,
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
      dateRange={dateRange}
      timing={timing}
      params={params}
      onClose={onClose}
    />
  );
}
