import React from 'react';
import { StrategyHeader, StrategyHeaderProps } from '@/domains/strategy/components/StrategyHeader';

type StrategyBuilderTopBarProps = StrategyHeaderProps & {
  strategyLimitNotice: string | null;
  lastBatchRunSummary: string | null;
};

export function StrategyBuilderTopBar({
  strategyLimitNotice,
  lastBatchRunSummary,
  ...headerProps
}: StrategyBuilderTopBarProps) {
  return (
    <>
      <StrategyHeader {...headerProps} />
      {strategyLimitNotice && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs font-medium text-amber-700">
          {strategyLimitNotice}
        </div>
      )}
      {lastBatchRunSummary && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-5 py-2 text-xs font-medium text-emerald-700">
          {lastBatchRunSummary}
        </div>
      )}
    </>
  );
}
