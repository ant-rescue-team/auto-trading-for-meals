import React, { useState } from 'react';
import { Loader2, Play, X } from 'lucide-react';
import { BacktestRangeMode, BacktestRunParams, BatchBacktestParams, RebalanceCycle } from '@/domains/strategy/contracts/strategyContract';

const CAPITAL_OPTIONS = [
  { value: '50000000', label: '5천만원' },
  { value: '100000000', label: '1억' },
  { value: '200000000', label: '2억' },
] as const;

const DEFAULT_CAPITAL = CAPITAL_OPTIONS[0].value;
const MAX_HOLDINGS_LIMIT = 10;
const REBALANCE_OPTIONS: Array<{ value: RebalanceCycle; label: string }> = [
  { value: 'WEEKLY', label: '1주' },
  { value: 'BIWEEKLY', label: '2주(BIWEEKLY)' },
  { value: 'MONTHLY', label: '1개월' },
];
const RANGE_MODE_OPTIONS: Array<{ value: BacktestRangeMode; label: string; description: string }> = [
  { value: 'FIVE_YEARS', label: '안정 5년', description: '시작일부터 최대 5년(오늘 이전까지)만 검증합니다.' },
  { value: 'ONE_YEAR', label: '빠른 1년', description: '시작일부터 최대 1년(오늘 이전까지)만 검증합니다.' },
];

const normalizeCapital = (value: string): string =>
  CAPITAL_OPTIONS.some((option) => option.value === value) ? value : DEFAULT_CAPITAL;

const normalizeStartDate = (value: string): string => {
  const trimmed = value?.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  return '';
};

const normalizeRebalanceCycle = (value: string): RebalanceCycle => {
  switch (value?.trim()) {
    case 'WEEKLY':
    case '1주':
      return 'WEEKLY';
    case 'SEMI_MONTHLY':
    case 'BIWEEKLY':
    case '2주':
      return 'BIWEEKLY';
    case 'EVERY_2_MONTHS':
    case 'BIMONTHLY':
    case '2개월':
      return 'MONTHLY';
    case 'QUARTERLY':
    case '3개월':
      return 'MONTHLY';
    case 'MONTHLY':
    case '1개월':
    default:
      return 'MONTHLY';
  }
};

const normalizeBacktestRangeMode = (value: string): BacktestRangeMode => {
  switch (value?.trim().toUpperCase()) {
    case 'ONE_YEAR':
      return 'ONE_YEAR';
    case 'FIVE_YEARS':
    case 'TO_TODAY':
    default:
      return 'FIVE_YEARS';
  }
};

const normalizeMaxHoldings = (value: string): string => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 1) {
    return '1';
  }
  return String(Math.min(MAX_HOLDINGS_LIMIT, Math.floor(numeric)));
};

const parseRateInput = (value: string): number => {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const isPercent = trimmed.endsWith('%');
  const numeric = Number(trimmed.replace(/%/g, '').replace(/,/g, ''));
  if (!Number.isFinite(numeric)) return 0;
  return isPercent ? numeric / 100 : numeric;
};

type StrategyBatchBacktestModalProps = {
  isOpen: boolean;
  isSubmitting: boolean;
  targets: Array<{ strategyId: number; label: string; detail: string }>;
  initialParams: BatchBacktestParams;
  onClose: () => void;
  onRun: (params: BacktestRunParams) => void;
};

export function StrategyBatchBacktestModal({
  isOpen,
  isSubmitting,
  targets,
  initialParams,
  onClose,
  onRun,
}: StrategyBatchBacktestModalProps) {
  const [startDate, setStartDate] = useState(normalizeStartDate(initialParams.startDate));
  const [fee, setFee] = useState(initialParams.fee);
  const [slippage, setSlippage] = useState(initialParams.slippage);
  const [capital, setCapital] = useState(normalizeCapital(initialParams.capital));
  const [rebalanceCycle, setRebalanceCycle] = useState<RebalanceCycle>(normalizeRebalanceCycle(initialParams.rebalanceCycle));
  const [maxHoldings, setMaxHoldings] = useState(normalizeMaxHoldings(initialParams.maxHoldings));
  const [backtestRangeMode, setBacktestRangeMode] = useState<BacktestRangeMode>(
    normalizeBacktestRangeMode(initialParams.backtestRangeMode),
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const resolvedSelectedId =
    selectedId && targets.some((item) => item.strategyId === selectedId)
      ? selectedId
      : (targets[0]?.strategyId ?? null);

  const resetToInitialParams = () => {
    setStartDate(normalizeStartDate(initialParams.startDate));
    setFee(initialParams.fee);
    setSlippage(initialParams.slippage);
    setCapital(normalizeCapital(initialParams.capital));
    setRebalanceCycle(normalizeRebalanceCycle(initialParams.rebalanceCycle));
    setMaxHoldings(normalizeMaxHoldings(initialParams.maxHoldings));
    setBacktestRangeMode(normalizeBacktestRangeMode(initialParams.backtestRangeMode));
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 px-4">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <div>
            <div className="text-base font-semibold text-zinc-900">백테스트</div>
            <div className="text-xs text-zinc-500">실행할 전략을 체크해서 선택할 수 있습니다.</div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isSubmitting) return;
              resetToInitialParams();
              onClose();
            }}
            disabled={isSubmitting}
            className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:bg-zinc-50"
          >
            <X size={14} />
          </button>
        </div>

        <div className="grid gap-2 p-4">
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-2">
            <div className="mb-1 text-xs font-semibold text-zinc-700">대상 전략 선택</div>
            <div className="hide-scrollbar max-h-36 space-y-1 overflow-y-auto pr-1">
              {targets.length === 0 && (
                <div className="text-xs text-zinc-400">실행 가능한 전략이 없습니다.</div>
              )}
              {targets.map((item) => {
                const checked = resolvedSelectedId === item.strategyId;
                return (
                  <label key={item.strategyId} className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-200 bg-white px-2 py-1.5">
                    <input
                      type="radio"
                      name="backtest-target"
                      checked={checked}
                      disabled={isSubmitting}
                      onChange={() => setSelectedId(item.strategyId)}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-700">{item.label}</div>
                      <div className="truncate text-[11px] text-zinc-400">{item.detail}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
          <label className="text-xs text-zinc-500">
            투자 시작일
            <input
              type="date"
              value={startDate}
              disabled={isSubmitting}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
            />
            <div className="mt-1 text-[11px] leading-snug text-zinc-400">
              {backtestRangeMode === 'ONE_YEAR'
                ? '투자 종료일은 시작일 기준 최대 1년이며, 오늘을 넘지 않습니다.'
                : '투자 종료일은 시작일 기준 최대 5년이며, 오늘을 넘지 않습니다.'}
            </div>
          </label>
          <div className="text-xs text-zinc-500">
            백테스트 기간
            <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {RANGE_MODE_OPTIONS.map((option) => {
                const selected = backtestRangeMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setBacktestRangeMode(option.value)}
                    className={`rounded-md border px-3 py-2 text-left transition ${
                      selected
                        ? 'border-[var(--color-oatmeal-brown)] bg-[var(--color-oatmeal-brown)]/10'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-zinc-800">{option.label}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-500">{option.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-xs text-zinc-500">
            투자 금액
            <div className="mt-1 grid grid-cols-3 gap-2">
              {CAPITAL_OPTIONS.map((option) => {
                const isSelected = capital === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setCapital(option.value)}
                    className={`h-9 rounded-md border text-sm font-semibold transition ${
                      isSelected
                        ? 'border-[var(--color-oatmeal-brown)] bg-[var(--color-oatmeal-brown)]/10 text-[var(--color-oatmeal-brown)]'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="text-xs text-zinc-500">
            리밸런싱 주기
            <select
              value={rebalanceCycle}
              disabled={isSubmitting}
              onChange={(e) => setRebalanceCycle(e.target.value as RebalanceCycle)}
              className="mt-1 h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
            >
              {REBALANCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <div className="mt-1 text-[11px] leading-snug text-zinc-400">
              설정한 기간마다 포트폴리오 비중을 전략 기준으로 재조정합니다.
            </div>
          </label>
          <label className="text-xs text-zinc-500">
            최대 보유 종목 수
            <input
              type="number"
              min={1}
              max={MAX_HOLDINGS_LIMIT}
              value={maxHoldings}
              disabled={isSubmitting}
              onChange={(e) => setMaxHoldings(normalizeMaxHoldings(e.target.value))}
              className="mt-1 h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
            />
            <div className="mt-1 text-[11px] leading-snug text-zinc-400">
              포트폴리오가 동시에 보유할 종목의 최대 개수입니다. 현재 MVP에서는 최대 10개까지 지원합니다.
            </div>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-zinc-500">
              수수료율
              <input
                value={fee}
                disabled={isSubmitting}
                onChange={(e) => setFee(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
              />
            </label>
            <label className="text-xs text-zinc-500">
              슬리피지
              <input
                value={slippage}
                disabled={isSubmitting}
                onChange={(e) => setSlippage(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-200 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              if (isSubmitting) return;
              resetToInitialParams();
              onClose();
            }}
            disabled={isSubmitting}
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            취소
          </button>
          <button
            type="button"
            disabled={!resolvedSelectedId || isSubmitting}
            onClick={() =>
              onRun({
                strategyId: resolvedSelectedId as number,
                startDate,
                feeRate: parseRateInput(fee),
                slippageRate: parseRateInput(slippage),
                capital: Number(capital),
                rebalanceCycle,
                maxHoldings: Number(normalizeMaxHoldings(maxHoldings)),
                backtestRangeMode,
              })
            }
            className="inline-flex items-center gap-1 rounded-md bg-[var(--color-oatmeal-brown)] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#6b5f42]"
          >
            {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
            {isSubmitting ? '실행 중...' : '실행'}
          </button>
        </div>
      </div>
    </div>
  );
}
