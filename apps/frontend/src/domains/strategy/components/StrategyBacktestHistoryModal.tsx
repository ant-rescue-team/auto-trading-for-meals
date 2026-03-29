import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock3, X } from 'lucide-react';
import {
  getStrategyBacktestGlobalProgressSseUrl,
  StrategyBacktestHistoryItem,
  StrategyBacktestProgressResult,
} from '@/domains/strategy/api/strategyBacktestApi';

type StrategyBacktestHistoryModalProps = {
  isOpen: boolean;
  strategyLabel?: string | null;
  isLoading: boolean;
  error: string | null;
  records: StrategyBacktestHistoryItem[];
  actionBacktestId?: string | null;
  actionType?: 'cancel' | 'delete' | null;
  onClose: () => void;
  onSelect: (record: StrategyBacktestHistoryItem) => void;
  onCancelRecord?: (record: StrategyBacktestHistoryItem) => void;
  onDeleteRecord?: (record: StrategyBacktestHistoryItem) => void;
};

const STATUS_LABELS: Record<string, string> = {
  COMPLETED: '완료',
  PREPARED: '완료',
  RUNNING: '진행중',
  RECEIVED: '접수',
  FAILED: '실패',
  CANCELED: '취소',
  CANCELLED: '취소',
};

const formatStatusLabel = (status: string | null | undefined): string => {
  const normalized = (status ?? '').trim().toUpperCase();
  if (!normalized) return '알 수 없음';
  return STATUS_LABELS[normalized] ?? normalized;
};

const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('ko-KR', { hour12: false });
};

const formatMoney = (value: number | null | undefined): string => {
  if (value == null || !Number.isFinite(value)) return '-';
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
};

const formatPercent = (value: number | null | undefined): string => {
  if (value == null || !Number.isFinite(value)) return '-';
  return `${(value * 100).toFixed(2)}%`;
};

const formatElapsed = (elapsedMs: number | null | undefined): string => {
  if (elapsedMs == null || elapsedMs < 0) return '-';
  if (elapsedMs < 1000) return `${elapsedMs}ms`;
  return `${(elapsedMs / 1000).toFixed(2)}s`;
};

const getStatusBadgeClassName = (status: string | null | undefined): string => {
  const normalized = (status ?? '').trim().toUpperCase();
  if (normalized === 'FAILED') {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  if (normalized === 'CANCELED' || normalized === 'CANCELLED') {
    return 'border-zinc-200 bg-zinc-100 text-zinc-600';
  }
  if (normalized === 'RUNNING' || normalized === 'RECEIVED') {
    return 'border-amber-200 bg-amber-50 text-amber-700';
  }
  return 'border-emerald-200 bg-emerald-50 text-emerald-700';
};

const TERMINAL_STATUSES = new Set([
  'COMPLETED',
  'SUCCESS',
  'SUCCEEDED',
  'PREPARED',
  'FAILED',
  'CANCELED',
  'CANCELLED',
]);

const isRunningLikeStatus = (status: string | null | undefined): boolean => {
  const normalized = (status ?? '').trim().toUpperCase();
  return normalized === 'RUNNING' || normalized === 'RECEIVED';
};

const normalizeProgressPercent = (value: number | null | undefined): number => {
  if (value == null || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.floor(value)));
};

const normalizeStatus = (status: string | null | undefined): string =>
  (status ?? '').trim().toUpperCase();

export function StrategyBacktestHistoryModal({
  isOpen,
  strategyLabel,
  isLoading,
  error,
  records,
  actionBacktestId,
  actionType,
  onClose,
  onSelect,
  onCancelRecord,
  onDeleteRecord,
}: StrategyBacktestHistoryModalProps) {
  const [progressByBacktestId, setProgressByBacktestId] = useState<
    Record<string, StrategyBacktestProgressResult>
  >({});

  const runningBacktestIds = useMemo(
    () =>
      records
        .filter((record) => isRunningLikeStatus(record.status))
        .map((record) => record.backtestId),
    [records],
  );

  useEffect(() => {
    if (!isOpen || runningBacktestIds.length === 0) {
      setProgressByBacktestId({});
      return;
    }

    const eventSource = new EventSource(getStrategyBacktestGlobalProgressSseUrl(), {
      withCredentials: true,
    });

    const consumeProgress = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as StrategyBacktestProgressResult;
        if (!payload?.backtestId) return;
        if (!runningBacktestIds.includes(payload.backtestId)) return;
        setProgressByBacktestId((prev) => ({
          ...prev,
          [payload.backtestId]: payload,
        }));
      } catch {
        // no-op
      }
    };

    eventSource.addEventListener('progress', consumeProgress as EventListener);
    return () => {
      eventSource.close();
    };
  }, [isOpen, runningBacktestIds]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-zinc-900/45 px-4">
      <div className="flex h-[78vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/60 bg-zinc-50 shadow-[0_24px_56px_-18px_rgba(82,82,91,0.35)]">
        <div className="flex items-center justify-between border-b border-zinc-200 bg-white/95 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Clock3 size={16} className="text-zinc-500" />
              <div className="text-lg font-bold text-zinc-900">백테스트 히스토리</div>
            </div>
            {strategyLabel && <div className="mt-1 text-xs text-zinc-500">{strategyLabel}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
            aria-label="히스토리 모달 닫기"
          >
            <X size={18} />
          </button>
        </div>

        <div className="hide-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
          {isLoading && (
            <div className="rounded-xl border border-zinc-200 bg-white px-4 py-10 text-center text-sm text-zinc-500">
              백테스트 히스토리를 불러오는 중입니다...
            </div>
          )}

          {!isLoading && error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-10 text-center text-sm text-rose-700">
              {error}
            </div>
          )}

          {!isLoading && !error && records.length === 0 && (
            <div className="rounded-xl border border-zinc-200 bg-white px-4 py-10 text-center text-sm text-zinc-500">
              백테스트 기록이 없습니다.
            </div>
          )}

          {!isLoading && !error && records.length > 0 && (
            <div className="space-y-3">
              {records.map((record) => (
                <div
                  key={record.backtestId}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (actionBacktestId) return;
                    onSelect(record);
                  }}
                  onKeyDown={(event) => {
                    if (actionBacktestId) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(record);
                    }
                  }}
                  className={`w-full rounded-2xl border border-zinc-200 bg-white p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50 ${actionBacktestId ? 'cursor-default' : 'cursor-pointer'}`}
                >
                  {(() => {
                    const liveProgress = progressByBacktestId[record.backtestId];
                    const effectiveStatus = liveProgress?.status ?? record.status;
                    const progressStatus = normalizeStatus(effectiveStatus);
                    const showProgress =
                      isRunningLikeStatus(progressStatus) && !TERMINAL_STATUSES.has(progressStatus);
                    const rawProgress = normalizeProgressPercent(liveProgress?.progressPercent);
                    const visualProgress = Math.max(rawProgress, progressStatus === 'RECEIVED' ? 8 : 3);
                    const isCancelable = progressStatus === 'RECEIVED' || progressStatus === 'RUNNING';
                    const isActionPending = actionBacktestId === record.backtestId;
                    const isActionDisabled = Boolean(actionBacktestId);

                    return (
                      <>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-zinc-500">백테스트 시작 시각</div>
                      <div className="text-sm font-semibold text-zinc-900">
                        {formatDateTime(record.startedAt ?? record.requestedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${getStatusBadgeClassName(effectiveStatus)}`}
                      >
                        {formatStatusLabel(effectiveStatus)}
                      </span>
                      {isCancelable ? (
                        onCancelRecord && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              onCancelRecord(record);
                            }}
                            disabled={isActionDisabled}
                            className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isActionPending && actionType === 'cancel' ? '취소중...' : '취소'}
                          </button>
                        )
                      ) : (
                        onDeleteRecord && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              onDeleteRecord(record);
                            }}
                            disabled={isActionDisabled}
                            className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isActionPending && actionType === 'delete' ? '삭제중...' : '삭제'}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                        {showProgress && (
                          <div className="mb-3">
                            <div className="mb-1 flex items-center justify-between text-[11px] text-amber-700">
                              <span>{liveProgress?.message?.trim() || '백테스트 접수/계산 진행 중'}</span>
                              <span className="font-mono">{visualProgress}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                              <div
                                className="h-full rounded-full bg-amber-500 transition-all duration-500"
                                style={{ width: `${visualProgress}%` }}
                              />
                            </div>
                          </div>
                        )}

                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                      <div className="mb-2 text-[11px] font-semibold tracking-wide text-zinc-500">
                        백테스트 설정
                      </div>
                      <div className="grid gap-1.5 text-xs text-zinc-700">
                        <div>
                          기간:{' '}
                          {record.startDate && record.endDate
                            ? `${record.startDate} ~ ${record.endDate}`
                            : '-'}
                        </div>
                        <div>수수료: {formatPercent(record.feeRate)}</div>
                        <div>슬리피지: {formatPercent(record.slippageRate)}</div>
                        <div>초기자본: {formatMoney(record.capital)}</div>
                        <div>
                          리밸런싱/보유수: {record.rebalanceCycle} / {record.maxHoldings}종목
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                      <div className="mb-2 text-[11px] font-semibold tracking-wide text-zinc-500">
                        백테스트 결과
                      </div>
                      <div className="grid gap-1.5 text-xs text-zinc-700">
                        <div>소요시간: {formatElapsed(record.elapsedMs)}</div>
                        <div>1년당 수익률: {formatPercent(record.cagr)}</div>
                        <div>승률: {formatPercent(record.winRate)}</div>
                        <div>MDD: {formatPercent(record.mdd)}</div>
                      </div>
                    </div>
                  </div>
                      </>
                    );
                  })()}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
