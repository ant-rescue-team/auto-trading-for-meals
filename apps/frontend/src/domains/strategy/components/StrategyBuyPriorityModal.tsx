import React, { useEffect, useMemo, useState } from 'react';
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

  const normalizedDraft = normalizeBuyPriorityConfig(draft, options);
  const optionById = useMemo(
    () => new Map(options.map((option) => [option.id, option])),
    [options],
  );
  const primaryOption = normalizedDraft.primaryCode
    ? optionById.get(normalizedDraft.primaryCode)
    : null;
  const secondaryOption = normalizedDraft.secondaryCode
    ? optionById.get(normalizedDraft.secondaryCode)
    : null;

  const toDirectionMeaning = (direction: BuyPriorityDirection) =>
    direction === 'DESC' ? '높은 순(값이 큰 종목 우선)' : '낮은 순(값이 작은 종목 우선)';

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[108] flex items-center justify-center bg-zinc-900/40 px-4">
      <div
        className="flex max-h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl"
        data-tutorial-id="strategy-buy-priority-modal"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <div>
            <div className="text-base font-semibold text-zinc-900">우선순위 선택</div>
            <div className="text-xs text-zinc-500">후보가 많을 때 어떤 종목을 먼저 살지 정합니다.</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:bg-zinc-50"
            aria-label="닫기"
          >
            <X size={14} />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-4">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">현재 설정</div>
            <div className="mt-1 text-sm font-semibold text-zinc-900">
              {formatBuyPrioritySummary(normalizedDraft, options)}
            </div>
          </div>

          <div className="grid gap-3">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-900">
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
                  className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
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
                  className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                >
                  {DIRECTION_OPTIONS.map((direction) => (
                    <option key={`primary-direction-${direction.value}`} value={direction.value}>
                      {direction.label}
                    </option>
                  ))}
                </select>
              </div>
              {primaryOption && (
                <div className="mt-2 rounded-md border border-zinc-200 bg-white px-2.5 py-2">
                  <div className="text-[11px] font-semibold text-zinc-700">1순위 기준 설명</div>
                  <div className="mt-1 text-xs leading-relaxed text-zinc-600">
                    {primaryOption.detailDescription}
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-zinc-500">
                    정렬 방향: {toDirectionMeaning(normalizedDraft.primaryDirection)}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-900">
                <ArrowDownUp size={14} />
                2순위 기준
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                <select
                  value={normalizedDraft.secondaryCode ?? ''}
                  onChange={(e) => setDraft((prev) => ({ ...prev, secondaryCode: e.target.value || null }))}
                  className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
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
                  className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {DIRECTION_OPTIONS.map((direction) => (
                    <option key={`secondary-direction-${direction.value}`} value={direction.value}>
                      {direction.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-2 rounded-md border border-zinc-200 bg-white px-2.5 py-2">
                <div className="text-[11px] font-semibold text-zinc-700">2순위 기준 설명</div>
                {secondaryOption ? (
                  <>
                    <div className="mt-1 text-xs leading-relaxed text-zinc-600">
                      {secondaryOption.detailDescription}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-zinc-500">
                      정렬 방향: {toDirectionMeaning(normalizedDraft.secondaryDirection)}
                    </div>
                  </>
                ) : (
                  <div className="mt-1 text-xs leading-relaxed text-zinc-500">
                    선택 안 함 상태입니다. 2순위를 고르면 기준 의미가 표시됩니다.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                기준별 의미
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {options.map((option) => (
                  <div
                    key={`meaning-${option.id}`}
                    className="rounded-md border border-zinc-200 bg-white px-2.5 py-2"
                  >
                    <div className="text-xs font-semibold text-zinc-900">{option.summaryName}</div>
                    <div className="mt-1 text-[11px] leading-relaxed text-zinc-600">
                      {option.detailDescription}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-[11px] leading-relaxed text-zinc-500">
              동률이면 20일 중앙값 거래대금 높은 순, 그다음 `symbol_id` 오름차순으로 정렬합니다.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-200 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => onSave(normalizedDraft)}
            data-tutorial-id="strategy-buy-priority-submit"
            className="rounded-md bg-[var(--color-oatmeal-brown)] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#6b5f42]"
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
