import React, { useEffect, useState } from 'react';
import { ArrowDownUp, X } from 'lucide-react';
import {
  BuyPriorityDirection,
  BuyPriorityTemplateOption,
  StrategyBuyPriorityConfig,
} from '@/domains/strategy/types';
import {
  formatBuyPrioritySummary,
  normalizeBuyPriorityConfig,
} from '@/domains/strategy/constants';

type StrategyBuyPriorityModalProps = {
  isOpen: boolean;
  options: BuyPriorityTemplateOption[];
  initialConfig: StrategyBuyPriorityConfig;
  onClose: () => void;
  onSave: (config: StrategyBuyPriorityConfig) => void;
  submitLabel?: string;
};

const DIRECTION_OPTIONS: Array<{ value: BuyPriorityDirection; label: string }> = [
  { value: 'DESC', label: '높은 순' },
  { value: 'ASC', label: '낮은 순' },
];

export function StrategyBuyPriorityModal({
  isOpen,
  options,
  initialConfig,
  onClose,
  onSave,
  submitLabel = '저장',
}: StrategyBuyPriorityModalProps) {
  const [draft, setDraft] = useState<StrategyBuyPriorityConfig>(initialConfig);

  useEffect(() => {
    setDraft(normalizeBuyPriorityConfig(initialConfig, options));
  }, [initialConfig, options]);

  if (!isOpen) {
    return null;
  }

  const normalizedDraft = normalizeBuyPriorityConfig(draft, options);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-700 bg-[#060b14] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-700 px-4 py-3">
          <div>
            <div className="text-base font-semibold text-zinc-100">우선순위 선택</div>
            <div className="text-xs text-zinc-400">후보가 많을 때 어떤 종목을 먼저 살지 정합니다.</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-600 bg-zinc-900 p-1.5 text-zinc-200 hover:bg-zinc-800"
            aria-label="닫기"
          >
            <X size={14} />
          </button>
        </div>

        <div className="grid gap-4 p-4">
          <div className="rounded-lg border border-zinc-700 bg-zinc-900/60 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">현재 설정</div>
            <div className="mt-1 text-sm font-semibold text-zinc-100">
              {formatBuyPrioritySummary(normalizedDraft, options)}
            </div>
          </div>

          <div className="grid gap-3">
            <div className="rounded-lg border border-zinc-700 bg-zinc-950/60 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <ArrowDownUp size={14} />
                1순위 기준
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                <select
                  value={normalizedDraft.primaryCode ?? ''}
                  onChange={(e) => {
                    const nextPrimaryCode = e.target.value || null;
                    setDraft((prev) => ({
                      ...prev,
                      primaryCode: nextPrimaryCode,
                      secondaryCode: prev.secondaryCode === nextPrimaryCode ? null : prev.secondaryCode,
                    }));
                  }}
                  className="h-10 rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
                >
                  {options.map((option) => (
                    <option key={`primary-${option.id}`} value={option.id}>
                      {option.summaryName}
                    </option>
                  ))}
                </select>
                <select
                  value={normalizedDraft.primaryDirection}
                  onChange={(e) => setDraft((prev) => ({ ...prev, primaryDirection: e.target.value as BuyPriorityDirection }))}
                  className="h-10 rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
                >
                  {DIRECTION_OPTIONS.map((direction) => (
                    <option key={`primary-direction-${direction.value}`} value={direction.value}>
                      {direction.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-700 bg-zinc-950/60 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <ArrowDownUp size={14} />
                2순위 기준
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                <select
                  value={normalizedDraft.secondaryCode ?? ''}
                  onChange={(e) => setDraft((prev) => ({ ...prev, secondaryCode: e.target.value || null }))}
                  className="h-10 rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
                >
                  <option value="">선택 안 함</option>
                  {options
                    .filter((option) => option.id !== normalizedDraft.primaryCode)
                    .map((option) => (
                      <option key={`secondary-${option.id}`} value={option.id}>
                        {option.summaryName}
                      </option>
                    ))}
                </select>
                <select
                  value={normalizedDraft.secondaryDirection}
                  onChange={(e) => setDraft((prev) => ({ ...prev, secondaryDirection: e.target.value as BuyPriorityDirection }))}
                  disabled={!normalizedDraft.secondaryCode}
                  className="h-10 rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {DIRECTION_OPTIONS.map((direction) => (
                    <option key={`secondary-direction-${direction.value}`} value={direction.value}>
                      {direction.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-700 bg-zinc-950/40 p-3 text-[11px] leading-relaxed text-zinc-400">
              동률이면 20일 중앙값 거래대금 높은 순, 그다음 `symbol_id` 오름차순으로 정렬합니다.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-700 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-600 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => onSave(normalizedDraft)}
            className="rounded-md border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/30"
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
