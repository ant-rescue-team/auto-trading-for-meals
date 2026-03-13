import React, { useMemo, useState } from 'react';
import { Play, X } from 'lucide-react';

type BatchBacktestParams = {
  startDate: string;
  endDate: string;
  fee: string;
  slippage: string;
  capital: string;
  rebalanceCycle: string;
  maxHoldings: string;
};

type StrategyBatchBacktestModalProps = {
  isOpen: boolean;
  targets: Array<{ id: string; label: string; detail: string }>;
  initialParams: BatchBacktestParams;
  onClose: () => void;
  onRun: (targetIds: string[], params: BatchBacktestParams) => void;
};

export function StrategyBatchBacktestModal({
  isOpen,
  targets,
  initialParams,
  onClose,
  onRun,
}: StrategyBatchBacktestModalProps) {
  const [startDate, setStartDate] = useState(initialParams.startDate);
  const [endDate, setEndDate] = useState(initialParams.endDate);
  const [fee, setFee] = useState(initialParams.fee);
  const [slippage, setSlippage] = useState(initialParams.slippage);
  const [capital, setCapital] = useState(initialParams.capital);
  const [rebalanceCycle, setRebalanceCycle] = useState(initialParams.rebalanceCycle);
  const [maxHoldings, setMaxHoldings] = useState(initialParams.maxHoldings);
  const [checkedById, setCheckedById] = useState<Record<string, boolean>>({});
  const selectedIds = useMemo(
    () => targets.filter((item) => checkedById[item.id] !== false).map((item) => item.id),
    [targets, checkedById],
  );

  const resetToInitialParams = () => {
    setStartDate(initialParams.startDate);
    setEndDate(initialParams.endDate);
    setFee(initialParams.fee);
    setSlippage(initialParams.slippage);
    setCapital(initialParams.capital);
    setRebalanceCycle(initialParams.rebalanceCycle);
    setMaxHoldings(initialParams.maxHoldings);
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-700 bg-[#060b14] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-700 px-4 py-3">
          <div>
            <div className="text-base font-semibold text-zinc-100">백테스트</div>
            <div className="text-xs text-zinc-400">실행할 전략을 체크해서 선택할 수 있습니다.</div>
          </div>
          <button
            type="button"
            onClick={() => {
              resetToInitialParams();
              onClose();
            }}
            className="rounded-md border border-zinc-600 bg-zinc-900 p-1.5 text-zinc-200 hover:bg-zinc-800"
          >
            <X size={14} />
          </button>
        </div>

        <div className="grid gap-2 p-4">
          <div className="rounded-md border border-zinc-700 bg-zinc-900/60 p-2">
            <div className="mb-1 text-xs font-semibold text-zinc-300">대상 전략 선택</div>
            <div className="hide-scrollbar max-h-36 space-y-1 overflow-y-auto pr-1">
              {targets.length === 0 && (
                <div className="text-xs text-zinc-500">실행 가능한 전략이 없습니다.</div>
              )}
              {targets.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-700 bg-zinc-950/70 px-2 py-1.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setCheckedById((prev) => ({ ...prev, [item.id]: e.target.checked }));
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-200">{item.label}</div>
                      <div className="truncate text-[11px] text-zinc-500">{item.detail}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-zinc-400">
              투자 시작일
              <input
                type="month"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
              />
            </label>
            <label className="text-xs text-zinc-400">
              투자 종료일
              <input
                type="month"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
              />
            </label>
          </div>
          <label className="text-xs text-zinc-400">
            투자 금액 (원)
            <input
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
            />
          </label>
          <label className="text-xs text-zinc-400">
            리밸런싱 주기
            <select
              value={rebalanceCycle}
              onChange={(e) => setRebalanceCycle(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
            >
              <option value="1주">1주</option>
              <option value="2주">2주</option>
              <option value="1개월">1개월</option>
              <option value="3개월">3개월</option>
            </select>
            <div className="mt-1 text-[11px] leading-snug text-zinc-500">
              설정한 기간마다 포트폴리오 비중을 전략 기준으로 재조정합니다.
            </div>
          </label>
          <label className="text-xs text-zinc-400">
            최대 보유 종목 수
            <input
              type="number"
              min={1}
              value={maxHoldings}
              onChange={(e) => setMaxHoldings(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
            />
            <div className="mt-1 text-[11px] leading-snug text-zinc-500">
              포트폴리오가 동시에 보유할 종목의 최대 개수입니다.
            </div>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-zinc-400">
              수수료율
              <input
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
              />
            </label>
            <label className="text-xs text-zinc-400">
              슬리피지
              <input
                value={slippage}
                onChange={(e) => setSlippage(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-700 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              resetToInitialParams();
              onClose();
            }}
            className="rounded-md border border-zinc-600 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            취소
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() =>
              onRun(selectedIds, {
                startDate,
                endDate,
                fee,
                slippage,
                capital,
                rebalanceCycle,
                maxHoldings,
              })
            }
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-emerald-50 hover:bg-emerald-400"
          >
            <Play size={14} />
            실행 ({selectedIds.length})
          </button>
        </div>
      </div>
    </div>
  );
}
