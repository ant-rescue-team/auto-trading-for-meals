import {
  BacktestState,
  BatchBacktestParams,
  StrategyDraftJson,
  StrategyWorkspaceJson,
} from '@/domains/strategy/contracts/strategyContract';
import { DataBlock, StrategyMap } from '@/domains/strategy/types';

type StrategyUiState = {
  dataBlocks: DataBlock[];
  strategies: Record<string, StrategyMap>;
  backtestStateByBlock: Record<string, BacktestState>;
  backtestParams: BatchBacktestParams;
};

const EMPTY_STRATEGY_MAP: StrategyMap = {
  entry: [],
  ranking: [],
  risk: [],
  execution: [],
  exit: [],
};

const cloneStrategyMap = (source?: Partial<StrategyMap>): StrategyMap => ({
  entry: [...(source?.entry ?? [])],
  ranking: [...(source?.ranking ?? [])],
  risk: [...(source?.risk ?? [])],
  execution: [...(source?.execution ?? [])],
  exit: [...(source?.exit ?? [])],
});

const summarizeScope = (draft: StrategyDraftJson): string => {
  if (draft.scope.targetMode === 'universe') {
    return `유니버스(${draft.scope.universeMarkets.join(', ') || '미선택'})`;
  }
  if (draft.scope.symbols.length === 0) return '종목 미선택';
  if (draft.scope.symbols.length === 1) {
    const target = draft.scope.symbols[0];
    return `${target.name}(${target.code})`;
  }
  const first = draft.scope.symbols[0];
  return `${first.name}(${first.code}) 외 ${draft.scope.symbols.length - 1}개`;
};

const toStrategyMap = (draft: StrategyDraftJson): StrategyMap => {
  const mapped = cloneStrategyMap();
  (Object.keys(mapped) as Array<keyof StrategyMap>).forEach((section) => {
    const rules = draft.rulesBySection[section] ?? [];
    mapped[section] = [...rules]
      .sort((a, b) => a.order - b.order)
      .filter((rule) => rule.enabled)
      .map((rule) => rule.expression.trim())
      .filter((line) => line.length > 0);
  });
  return mapped;
};

const toDataBlock = (draft: StrategyDraftJson): DataBlock => ({
  id: draft.clientId,
  name: summarizeScope(draft),
  summary: draft.description,
  strategyName: draft.name,
  targetMode: draft.scope.targetMode,
  universeMarkets: [...draft.scope.universeMarkets],
  targets: draft.scope.symbols.map((symbol) => ({ ...symbol })),
  mode: draft.ui.mode,
  isCompleted: draft.ui.isCompleted,
  hasCompletedOnce: draft.ui.hasCompletedOnce,
  editingSection: draft.ui.editingSection,
  savedStrategyId: draft.ui.savedStrategyId,
});

export const fromStrategyWorkspaceJson = (workspace: StrategyWorkspaceJson): StrategyUiState => {
  const drafts = workspace.strategies;
  if (drafts.length === 0) {
    return {
      dataBlocks: [
        {
          id: 'strategy-root',
          name: '유니버스(KOSPI)',
          summary: 'Universe: KOSPI',
          strategyName: '새 전략 1',
          targetMode: 'universe',
          universeMarkets: ['KOSPI'],
          targets: [],
          mode: 'custom',
          isCompleted: false,
          hasCompletedOnce: false,
          editingSection: null,
        },
      ],
      strategies: { 'strategy-root': cloneStrategyMap(EMPTY_STRATEGY_MAP) },
      backtestStateByBlock: { 'strategy-root': 'none' },
      backtestParams: workspace.backtestDefaults,
    };
  }

  const dataBlocks = drafts.map(toDataBlock);
  const strategies = Object.fromEntries(
    drafts.map((draft) => [draft.clientId, toStrategyMap(draft)]),
  ) as Record<string, StrategyMap>;
  const backtestStateByBlock = Object.fromEntries(
    drafts.map((draft) => [draft.clientId, draft.backtestState]),
  ) as Record<string, BacktestState>;

  return {
    dataBlocks,
    strategies,
    backtestStateByBlock,
    backtestParams: workspace.backtestDefaults,
  };
};
