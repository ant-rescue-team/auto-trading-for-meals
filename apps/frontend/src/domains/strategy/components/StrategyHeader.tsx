import React from 'react';
import { Plus } from 'lucide-react';

export type StrategyHeaderProps = {
  batchTargetCount: number;
  strategyCount: number;
  maxStrategyCount: number;
  canCreateDataBlock: boolean;
  canOpenTutorial: boolean;
  tutorialDisabledReason?: string;
  onOpenBatchBacktest: () => void;
  onCreateDataBlock: () => void;
  onOpenTutorial: () => void;
};

export function StrategyHeader({
  batchTargetCount,
  strategyCount,
  maxStrategyCount,
  canCreateDataBlock,
  canOpenTutorial,
  tutorialDisabledReason,
  onOpenBatchBacktest,
  onCreateDataBlock,
  onOpenTutorial,
}: StrategyHeaderProps) {
  return (
    <section
      className="border-b border-zinc-200 bg-white px-5 py-4"
      data-tutorial-id="strategy-header"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">전략 빌더</h1>
          <p className="text-sm text-zinc-500">
            전략을 작성하고 바로 백테스트를 실행해 성과를 확인할 수 있습니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="rounded-md border border-zinc-200 bg-white px-3 py-1 text-sm text-zinc-700"
            data-tutorial-id="strategy-count"
          >
            전략 {strategyCount} / {maxStrategyCount}
          </span>
          <button
            type="button"
            onClick={onOpenTutorial}
            disabled={!canOpenTutorial}
            title={!canOpenTutorial ? tutorialDisabledReason : ''}
            data-tutorial-id="strategy-tutorial-button"
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
              canOpenTutorial
                ? 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                : 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400'
            }`}
          >
            튜토리얼 보기
          </button>
          <button
            type="button"
            onClick={onOpenBatchBacktest}
            disabled={batchTargetCount === 0}
            data-tutorial-id="strategy-backtest-button"
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
              batchTargetCount > 0
                ? 'border border-amber-500/60 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25'
                : 'border border-zinc-200 bg-zinc-100 text-zinc-400'
            }`}
            title={batchTargetCount > 0 ? '' : '백테스트 대상 전략이 없습니다.'}
          >
            백테스트 ({batchTargetCount})
          </button>
          <button
            type="button"
            onClick={onCreateDataBlock}
            disabled={!canCreateDataBlock}
            title={canCreateDataBlock ? '' : `전략은 최대 ${maxStrategyCount}개까지 생성할 수 있습니다.`}
            data-tutorial-id="strategy-create-button"
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium ${
              canCreateDataBlock
                ? 'bg-[var(--color-oatmeal-brown)] text-white hover:bg-[#6b5f42]'
                : 'cursor-not-allowed bg-zinc-200 text-zinc-500'
            }`}
          >
            <Plus size={14} /> 전략 생성
          </button>
        </div>
      </div>
    </section>
  );
}
