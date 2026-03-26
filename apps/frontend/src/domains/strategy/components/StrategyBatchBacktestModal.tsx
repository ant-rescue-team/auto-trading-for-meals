import React, { useEffect, useState } from 'react';
import { Loader2, Play, X } from 'lucide-react';
import { BacktestRangeMode, BacktestRunParams, BatchBacktestParams, RebalanceCycle } from '@/domains/strategy/contracts/strategyContract';

const CAPITAL_OPTIONS = [
  { value: '50000000', label: '5천만원' },
  { value: '100000000', label: '1억' },
  { value: '200000000', label: '2억' },
] as const;

const DEFAULT_CAPITAL = CAPITAL_OPTIONS[0].value;
const MAX_HOLDINGS_LIMIT = 10;
const START_DATE_MIN: DateParts = { year: 2015, month: 1, day: 1 };
const REBALANCE_OPTIONS: Array<{ value: RebalanceCycle; label: string }> = [
  { value: 'WEEKLY', label: '1주' },
  { value: 'BIWEEKLY', label: '2주(BIWEEKLY)' },
  { value: 'MONTHLY', label: '1개월' },
];
const RANGE_MODE_OPTIONS: Array<{ value: BacktestRangeMode; label: string; description: string }> = [
  { value: 'FIVE_YEARS', label: '안정 5년', description: '시작일부터 최대 5년(오늘 이전까지)만 검증합니다.' },
  { value: 'ONE_YEAR', label: '빠른 1년', description: '시작일부터 최대 1년(오늘 이전까지)만 검증합니다.' },
];
const STEP_OPTIONS = [
  { title: '전략 선택', description: '실행할 전략을 선택합니다.' },
  { title: '기간 설정', description: '투자 시작일과 검증 기간을 정합니다.' },
  { title: '실행 옵션', description: '금액, 리밸런싱, 비용을 입력합니다.' },
] as const;
const LAST_STEP_INDEX = STEP_OPTIONS.length - 1;

const normalizeCapital = (value: string): string =>
  CAPITAL_OPTIONS.some((option) => option.value === value) ? value : DEFAULT_CAPITAL;

const normalizeStartDate = (value: string): string => {
  const trimmed = value?.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  return '';
};

type DateParts = {
  year: number;
  month: number;
  day: number;
};

const pad2 = (value: number) => String(value).padStart(2, '0');

const formatDateParts = ({ year, month, day }: DateParts): string =>
  `${year}-${pad2(month)}-${pad2(day)}`;

const parseDateParts = (value: string): DateParts | null => {
  const normalized = normalizeStartDate(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12) return null;
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day < 1 || day > daysInMonth) return null;
  return { year, month, day };
};

const toDateParts = (value: Date): DateParts => ({
  year: value.getFullYear(),
  month: value.getMonth() + 1,
  day: value.getDate(),
});

const toDate = ({ year, month, day }: DateParts): Date =>
  new Date(year, month - 1, day);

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
  const [currentStep, setCurrentStep] = useState(0);
  const today = new Date();
  const minStartDate = toDate(START_DATE_MIN);
  const maxStartDateRaw = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  maxStartDateRaw.setFullYear(maxStartDateRaw.getFullYear() - 1);
  const maxStartDate =
    maxStartDateRaw.getTime() < minStartDate.getTime() ? minStartDate : maxStartDateRaw;
  const minStartParts = toDateParts(minStartDate);
  const maxStartParts = toDateParts(maxStartDate);

  const clampDatePartsToRange = (parts: DateParts): DateParts => {
    const candidate = toDate(parts);
    if (candidate.getTime() < minStartDate.getTime()) return minStartParts;
    if (candidate.getTime() > maxStartDate.getTime()) return maxStartParts;
    return {
      year: candidate.getFullYear(),
      month: candidate.getMonth() + 1,
      day: candidate.getDate(),
    };
  };

  const parsedStartDate = parseDateParts(startDate);
  const startDateParts = clampDatePartsToRange(parsedStartDate ?? maxStartParts);
  const clampedStartDate = formatDateParts(startDateParts);

  useEffect(() => {
    if (startDate === clampedStartDate) return;
    setStartDate(clampedStartDate);
  }, [clampedStartDate, startDate]);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentStep(0);
  }, [isOpen]);

  const yearOptions = Array.from(
    { length: maxStartParts.year - minStartParts.year + 1 },
    (_, idx) => maxStartParts.year - idx,
  );
  const monthMin =
    startDateParts.year === minStartParts.year ? minStartParts.month : 1;
  const monthMax =
    startDateParts.year === maxStartParts.year ? maxStartParts.month : 12;
  const monthOptions = Array.from(
    { length: monthMax - monthMin + 1 },
    (_, idx) => monthMin + idx,
  );
  const daysInMonth = new Date(startDateParts.year, startDateParts.month, 0).getDate();
  const dayMin =
    startDateParts.year === minStartParts.year &&
    startDateParts.month === minStartParts.month
      ? minStartParts.day
      : 1;
  const dayMax =
    startDateParts.year === maxStartParts.year &&
    startDateParts.month === maxStartParts.month
      ? maxStartParts.day
      : daysInMonth;
  const dayOptions = Array.from(
    { length: dayMax - dayMin + 1 },
    (_, idx) => dayMin + idx,
  );
  const resolvedSelectedId =
    selectedId && targets.some((item) => item.strategyId === selectedId)
      ? selectedId
      : (targets[0]?.strategyId ?? null);

  const updateStartDateParts = (next: Partial<DateParts>) => {
    const year = next.year ?? startDateParts.year;
    const month = next.month ?? startDateParts.month;
    const maxDay = new Date(year, month, 0).getDate();
    const day = Math.min(Math.max(next.day ?? startDateParts.day, 1), maxDay);
    const clamped = clampDatePartsToRange({ year, month, day });
    setStartDate(formatDateParts(clamped));
  };

  const resetToInitialParams = () => {
    const normalizedStartDate = normalizeStartDate(initialParams.startDate);
    const parsedInitial = parseDateParts(normalizedStartDate);
    const clampedInitial = clampDatePartsToRange(parsedInitial ?? maxStartParts);
    setStartDate(formatDateParts(clampedInitial));
    setFee(initialParams.fee);
    setSlippage(initialParams.slippage);
    setCapital(normalizeCapital(initialParams.capital));
    setRebalanceCycle(normalizeRebalanceCycle(initialParams.rebalanceCycle));
    setMaxHoldings(normalizeMaxHoldings(initialParams.maxHoldings));
    setBacktestRangeMode(normalizeBacktestRangeMode(initialParams.backtestRangeMode));
    setCurrentStep(0);
  };

  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === LAST_STEP_INDEX;
  const canMoveNext = currentStep !== 0 || Boolean(resolvedSelectedId);
  const currentStepMeta = STEP_OPTIONS[currentStep] ?? STEP_OPTIONS[0];

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[108] flex items-center justify-center bg-zinc-900/40 px-4">
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white shadow-xl"
        data-tutorial-id="strategy-backtest-modal"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <div>
            <div className="text-base font-semibold text-zinc-900">백테스트</div>
            <div className="text-xs text-zinc-500">{currentStepMeta.description}</div>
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

        <div className="px-4 pt-3">
          <div className="grid grid-cols-3 gap-2">
            {STEP_OPTIONS.map((step, index) => {
              const isActive = index === currentStep;
              const isCompleted = index < currentStep;
              return (
                <button
                  key={step.title}
                  type="button"
                  disabled={isSubmitting || (index > 0 && !resolvedSelectedId)}
                  onClick={() => setCurrentStep(index)}
                  className={`rounded-md border px-2 py-1.5 text-left transition ${
                    isActive
                      ? 'border-[var(--color-oatmeal-brown)] bg-[var(--color-oatmeal-brown)]/10'
                      : isCompleted
                        ? 'border-zinc-300 bg-zinc-50'
                        : 'border-zinc-200 bg-white'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-zinc-700">
                    {index + 1}. {step.title}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-2 p-4">
          <div className="text-xs font-semibold text-zinc-600">
            {currentStep + 1} / {STEP_OPTIONS.length} 단계 · {currentStepMeta.title}
          </div>

          {currentStep === 0 && (
            <div className="rounded-md border border-zinc-200 bg-zinc-50 p-2">
              <div className="mb-1 text-xs font-semibold text-zinc-700">대상 전략 선택</div>
              <div className="hide-scrollbar max-h-44 space-y-1 overflow-y-auto pr-1">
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
          )}

          {currentStep === 1 && (
            <>
              <label className="text-xs text-zinc-500">
                투자 시작일
                <div className="mt-1 grid grid-cols-3 gap-2">
                  <select
                    value={startDateParts.year}
                    disabled={isSubmitting}
                    onChange={(e) => updateStartDateParts({ year: Number(e.target.value) })}
                    className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  >
                    {yearOptions.map((year) => (
                      <option key={`start-year-${year}`} value={year}>
                        {year}년
                      </option>
                    ))}
                  </select>
                  <select
                    value={startDateParts.month}
                    disabled={isSubmitting}
                    onChange={(e) => updateStartDateParts({ month: Number(e.target.value) })}
                    className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  >
                    {monthOptions.map((month) => (
                      <option key={`start-month-${month}`} value={month}>
                        {month}월
                      </option>
                    ))}
                  </select>
                  <select
                    value={Math.min(Math.max(startDateParts.day, dayMin), dayMax)}
                    disabled={isSubmitting}
                    onChange={(e) => updateStartDateParts({ day: Number(e.target.value) })}
                    className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                  >
                    {dayOptions.map((day) => (
                      <option key={`start-day-${day}`} value={day}>
                        {day}일
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-1 text-[11px] leading-snug text-zinc-400">
                  선택 가능 범위: 2015-01-01 ~ {formatDateParts(maxStartParts)}
                </div>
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
            </>
          )}

          {currentStep === 2 && (
            <>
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
              포트폴리오가 동시에 보유할 종목의 최대 개수입니다. 최대 10개까지 설정할 수 있습니다.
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
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-4 py-3">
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
          <div className="flex items-center gap-2">
            {!isFirstStep && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
                className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                이전
              </button>
            )}
            {!isLastStep && (
              <button
                type="button"
                disabled={isSubmitting || !canMoveNext}
                onClick={() => setCurrentStep((prev) => Math.min(LAST_STEP_INDEX, prev + 1))}
                className="rounded-md border border-[var(--color-oatmeal-brown)] bg-[var(--color-oatmeal-brown)]/10 px-3 py-1.5 text-sm font-semibold text-[var(--color-oatmeal-brown)] disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400"
              >
                다음
              </button>
            )}
            {isLastStep && (
              <button
                type="button"
                disabled={!resolvedSelectedId || isSubmitting}
                data-tutorial-id="strategy-backtest-run-button"
                onClick={() =>
                  onRun({
                    strategyId: resolvedSelectedId as number,
                    startDate: clampedStartDate,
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
