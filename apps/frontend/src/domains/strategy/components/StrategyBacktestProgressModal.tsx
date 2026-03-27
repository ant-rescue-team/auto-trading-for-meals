import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import {
  StrategyBacktestProgressResult,
  getStrategyBacktestProgressSseUrl,
} from '@/domains/strategy/api/strategyBacktestApi';

const COMPLETED_STATUSES = new Set(['COMPLETED', 'SUCCESS', 'SUCCEEDED', 'PREPARED']);
const FAILED_STATUSES = new Set(['FAILED', 'CANCELED', 'CANCELLED']);

type StrategyBacktestProgressModalProps = {
  isOpen: boolean;
  backtestId: string | null;
  strategyLabel?: string | null;
  isCanceling: boolean;
  onClose: () => void;
  onCancel: () => void;
  onCompleted: () => void;
  onFailed: (message: string) => void;
};

export function StrategyBacktestProgressModal({
  isOpen,
  backtestId,
  strategyLabel,
  isCanceling,
  onClose,
  onCancel,
  onCompleted,
  onFailed,
}: StrategyBacktestProgressModalProps) {
  const [progress, setProgress] = useState<StrategyBacktestProgressResult | null>(null);
  const isTerminalHandledRef = useRef(false);

  useEffect(() => {
    if (!isOpen || !backtestId) return;

    let eventSource: EventSource | null = null;
    isTerminalHandledRef.current = false;

    const consumeProgress = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as StrategyBacktestProgressResult;
        if (!payload || payload.backtestId !== backtestId) return;

        setProgress(payload);
        const status = (payload.status ?? '').toUpperCase();
        if (COMPLETED_STATUSES.has(status) && !isTerminalHandledRef.current) {
          isTerminalHandledRef.current = true;
          onCompleted();
          return;
        }
        if (FAILED_STATUSES.has(status) && !isTerminalHandledRef.current) {
          isTerminalHandledRef.current = true;
          onFailed(payload.message?.trim() || '백테스트가 실패했습니다.');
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
      // no-op
    };

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [isOpen, backtestId, onCompleted, onFailed]);

  if (!isOpen || !backtestId || typeof document === 'undefined') {
    return null;
  }

  const percent = Math.max(0, Math.min(100, Math.floor(progress?.progressPercent ?? 0)));
  const message = progress?.message?.trim() || '백테스트 계산 중';
  const processed = progress?.processedTradingDays ?? 0;
  const total = progress?.totalTradingDays ?? 0;
  const currentDate = progress?.currentDate ?? '-';

  return createPortal(
    <>
      <div className="fixed inset-0 z-[109] flex items-center justify-center bg-zinc-900/40 px-4">
        <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
            <div>
              <div className="text-base font-semibold text-zinc-900">백테스트 진행 중</div>
              <div className="text-xs text-zinc-500">{strategyLabel || '전략'} 계산 상태를 실시간으로 받고 있습니다.</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:bg-zinc-50"
            >
              <X size={14} />
            </button>
          </div>

          <div className="p-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Loader2 size={14} className="animate-spin" />
                  <span>{message}</span>
                </div>
                <span className="font-mono text-[11px]">{percent}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-amber-700/90">
                <span />
                <span>
                  기준일 {currentDate} · 거래일 {processed}/{total}
                </span>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={isCanceling}
                  onClick={onCancel}
                  className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isCanceling && <Loader2 size={12} className="animate-spin" />}
                  {isCanceling ? '중단 요청 중...' : '백테스트 중단'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
