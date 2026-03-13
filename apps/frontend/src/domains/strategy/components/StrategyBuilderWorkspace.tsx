import React from 'react';
import { StrategyBoard, StrategyBoardProps } from '@/domains/strategy/components/StrategyBoard';

type StrategyBuilderWorkspaceProps = {
  boardProps: StrategyBoardProps;
};

export function StrategyBuilderWorkspace({ boardProps }: StrategyBuilderWorkspaceProps) {
  return (
    <section className="flex min-h-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-strategy-surface">
        <div className="min-h-0 flex-1 px-4 py-4">
          <StrategyBoard {...boardProps} />
        </div>
      </div>
    </section>
  );
}
