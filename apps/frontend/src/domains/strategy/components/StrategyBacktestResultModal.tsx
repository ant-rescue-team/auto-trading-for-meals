import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  fetchStrategyBacktestEvents,
  fetchStrategyBacktestOverview,
  fetchStrategyBacktestReturns,
  StrategyBacktestEventsResult,
  StrategyBacktestOverviewResult,
  StrategyBacktestReturnsResult,
} from '@/domains/strategy/api/strategyBacktestApi';

type ResultTab = 'overview' | 'returns' | 'events';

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

const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('ko-KR', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const formatElapsed = (elapsedMs: number | null | undefined): string => {
  if (elapsedMs == null || elapsedMs < 0) return '-';
  if (elapsedMs < 1000) return `${elapsedMs}ms`;
  return `${(elapsedMs / 1000).toFixed(2)}s`;
};

export function StrategyBacktestResultModal({
  isOpen,
  backtestId,
  strategyLabel,
  timing,
  onClose,
}: StrategyBacktestResultModalProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');
  const [overview, setOverview] = useState<StrategyBacktestOverviewResult | null>(null);
  const [returnsData, setReturnsData] = useState<StrategyBacktestReturnsResult | null>(null);
  const [eventsData, setEventsData] = useState<StrategyBacktestEventsResult | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [returnsLoading, setReturnsLoading] = useState(false);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [returnsError, setReturnsError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !backtestId) return;
    setActiveTab('overview');
    setOverview(null);
    setReturnsData(null);
    setEventsData(null);
    setOverviewLoading(false);
    setReturnsLoading(false);
    setEventsLoading(false);
    setOverviewError(null);
    setReturnsError(null);
    setEventsError(null);
  }, [isOpen, backtestId]);

  useEffect(() => {
    if (!isOpen || !backtestId || overview) return;
    let cancelled = false;
    setOverviewLoading(true);
    void fetchStrategyBacktestOverview(backtestId)
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        setOverviewError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setOverviewError('백테스트 개요를 불러오지 못했습니다.');
      })
      .finally(() => {
        if (cancelled) return;
        setOverviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, backtestId, overview]);

  useEffect(() => {
    if (!isOpen || !backtestId || activeTab !== 'returns' || returnsData) return;
    let cancelled = false;
    setReturnsLoading(true);
    void fetchStrategyBacktestReturns(backtestId)
      .then((data) => {
        if (cancelled) return;
        setReturnsData(data);
        setReturnsError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setReturnsError('수익률 시계열을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (cancelled) return;
        setReturnsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, backtestId, isOpen, returnsData]);

  useEffect(() => {
    if (!isOpen || !backtestId || activeTab !== 'events' || eventsData) return;
    let cancelled = false;
    setEventsLoading(true);
    void fetchStrategyBacktestEvents(backtestId)
      .then((data) => {
        if (cancelled) return;
        setEventsData(data);
        setEventsError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setEventsError('이벤트별 보유 종목을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (cancelled) return;
        setEventsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, backtestId, eventsData, isOpen]);

  if (!isOpen || !backtestId) {
    return null;
  }

  const renderBody = () => {
    if (activeTab === 'overview') {
      if (overviewLoading) {
        return (
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 size={16} className="animate-spin" />
            백테스트 개요를 불러오는 중...
          </div>
        );
      }
      if (overviewError) {
        return <div className="text-sm text-rose-600">{overviewError}</div>;
      }
      if (!overview) {
        return <div className="text-sm text-zinc-400">백테스트 개요 데이터가 없습니다.</div>;
      }
      return (
        <pre className="hide-scrollbar max-h-[50vh] overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-xs leading-6 text-zinc-700">
          {JSON.stringify(overview, null, 2)}
        </pre>
      );
    }

    if (activeTab === 'returns') {
      if (returnsLoading) {
        return (
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 size={16} className="animate-spin" />
            수익률 시계열을 불러오는 중...
          </div>
        );
      }
      if (returnsError) {
        return <div className="text-sm text-rose-600">{returnsError}</div>;
      }
      if (!returnsData) {
        return <div className="text-sm text-zinc-400">수익률 시계열 데이터가 없습니다.</div>;
      }
      return (
        <pre className="hide-scrollbar max-h-[50vh] overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-xs leading-6 text-zinc-700">
          {JSON.stringify(returnsData, null, 2)}
        </pre>
      );
    }

    if (eventsLoading) {
      return (
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 size={16} className="animate-spin" />
          이벤트별 보유 종목을 불러오는 중...
          </div>
      );
    }
    if (eventsError) {
      return <div className="text-sm text-rose-600">{eventsError}</div>;
    }
    if (!eventsData) {
      return <div className="text-sm text-zinc-400">이벤트별 보유 종목 데이터가 없습니다.</div>;
    }
    return (
      <pre className="hide-scrollbar max-h-[50vh] overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-xs leading-6 text-zinc-700">
        {JSON.stringify(eventsData, null, 2)}
      </pre>
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-900/40 px-4">
      <div className="w-full max-w-4xl rounded-2xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <div>
            <div className="text-base font-semibold text-zinc-900">백테스트 결과</div>
            <div className="text-xs text-zinc-500">
              {strategyLabel ? `${strategyLabel} · ` : ''}
              요청ID {backtestId}
            </div>
            <div className="mt-1 text-[11px] text-zinc-400">
              시작 {formatDateTime(timing?.startedAt)} · 종료 {formatDateTime(timing?.finishedAt)} · 소요 {formatElapsed(timing?.elapsedMs)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:bg-zinc-50"
          >
            <X size={14} />
          </button>
        </div>

        <div className="flex items-center gap-2 border-b border-zinc-200 px-4 py-3">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
              activeTab === 'overview'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-zinc-50 text-zinc-600 border border-zinc-200 hover:bg-zinc-100'
            }`}
          >
            개요
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('returns')}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
              activeTab === 'returns'
                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                : 'bg-zinc-50 text-zinc-600 border border-zinc-200 hover:bg-zinc-100'
            }`}
          >
            수익률 시계열
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
              activeTab === 'events'
                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                : 'bg-zinc-50 text-zinc-600 border border-zinc-200 hover:bg-zinc-100'
            }`}
          >
            이벤트별 보유 종목
          </button>
        </div>

        <div className="p-4">{renderBody()}</div>
      </div>
    </div>
  );
}
