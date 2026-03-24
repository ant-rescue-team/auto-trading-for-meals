import {
  BacktestRangeMode,
  BacktestState,
  BatchBacktestParams,
  StrategyDraftJson,
  StrategyBuyPriorityJson,
  StrategyLifecycleStatus,
  StrategyRuleJson,
  StrategyWorkspaceJson,
} from '@/domains/strategy/contracts/strategyContract';
import { DataBlock, StrategyMap, StrategyRuleValue } from '@/domains/strategy/types';

const DEFAULT_BUY_PRIORITY: StrategyBuyPriorityJson = {
  primaryCode: null,
  primaryDirection: 'DESC',
  secondaryCode: null,
  secondaryDirection: 'DESC',
};

const normalizeStartDate = (value: string): string => {
  const trimmed = value?.trim();
  if (!trimmed) return '2015-01-01';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  return '2015-01-01';
};

const normalizeRebalanceCycle = (value: string): BatchBacktestParams['rebalanceCycle'] => {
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

export type StrategyUiState = {
  dataBlocks: DataBlock[];
  strategies: Record<string, StrategyMap>;
  backtestStateByBlock: Record<string, BacktestState>;
  backtestParams: BatchBacktestParams;
};

const EMPTY_STRATEGY_MAP: StrategyMap = {
  universe: [],
  entry: [],
  regime: [],
  sizing: [],
  exit: [],
};

const STRATEGY_SECTIONS: Array<keyof StrategyMap> = ['universe', 'entry', 'regime', 'sizing', 'exit'];

const normalizeSectionKey = (value: string): keyof StrategyMap => {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'universe' || normalized === 'entry' || normalized === 'regime' || normalized === 'sizing' || normalized === 'exit') {
    return normalized;
  }
  throw new Error(`Invalid strategy section key: ${value}`);
};

export const DEFAULT_STRATEGY_WORKSPACE: StrategyWorkspaceJson = {
  schemaVersion: 1,
  backtestDefaults: {
    startDate: '2015-01-01',
    endDate: '2026-03-01',
    backtestRangeMode: 'FIVE_YEARS',
    fee: '0.1%',
    slippage: '0.05%',
    capital: '50000000',
    rebalanceCycle: 'WEEKLY',
    maxHoldings: '10',
  },
  strategies: [],
};

const cloneStrategyMap = (source?: Partial<StrategyMap>): StrategyMap => ({
  universe: (source?.universe ?? []).map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) })),
  entry: (source?.entry ?? []).map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) })),
  regime: (source?.regime ?? []).map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) })),
  sizing: (source?.sizing ?? []).map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) })),
  exit: (source?.exit ?? []).map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) })),
});

const summarizeScope = (draft: StrategyDraftJson): string => {
  const majors = draft.scope.sectorMajors ?? [];
  const sectors = draft.scope.sectors ?? ((draft.scope as StrategyDraftJson['scope'] & { sectorMinors?: StrategyDraftJson['scope']['sectors'] }).sectorMinors ?? []);
  if (sectors.length > 0) {
    return `유니버스(${draft.scope.universeMarkets.join(', ') || '미선택'}) · 업종 ${sectors.length}개`;
  }
  if (majors.length > 0) {
    return `유니버스(${draft.scope.universeMarkets.join(', ') || '미선택'}) · 업종 대분류 ${majors.length}개`;
  }
  return `유니버스(${draft.scope.universeMarkets.join(', ') || '미선택'})`;
};

const toStrategyMap = (draft: StrategyDraftJson): StrategyMap => {
  const mapped = cloneStrategyMap();
  const groupedRules = Object.entries(draft.rulesBySection ?? {}).reduce((acc, [rawSection, rules]) => {
    const section = normalizeSectionKey(rawSection);
    acc[section] = [...(acc[section] ?? []), ...(rules ?? [])];
    return acc;
  }, cloneStrategyMap() as Record<keyof StrategyMap, StrategyRuleJson[]>);

  STRATEGY_SECTIONS.forEach((section) => {
    const rules = groupedRules[section] ?? [];
    mapped[section] = [...rules]
      .sort((a, b) => a.order - b.order)
      .filter((rule) => rule.enabled)
      .map((rule) => ({
        id: rule.id,
        section,
        order: rule.order,
        templateCode: rule.templateCode,
        expression: rule.expression.trim(),
        params: [...rule.params].sort((a, b) => a.order - b.order),
        enabled: rule.enabled,
      }))
      .filter((rule) => rule.expression.length > 0);
  });
  return mapped;
};

const toDataBlock = (draft: StrategyDraftJson): DataBlock => ({
  id: draft.clientId,
  strategyId: draft.id ?? null,
  name: summarizeScope(draft),
  summary: draft.description,
  strategyName: draft.name,
  targetMode: draft.scope.targetMode,
  universeMarkets: [...draft.scope.universeMarkets],
  targets: draft.scope.symbols.map((symbol) => ({ ...symbol })),
  sectorScope: {
    majors: [...(draft.scope.sectorMajors ?? [])],
    sectors: [...(draft.scope.sectors ?? ((draft.scope as StrategyDraftJson['scope'] & { sectorMinors?: StrategyDraftJson['scope']['sectors'] }).sectorMinors ?? []))],
  },
  mode: draft.ui.mode,
  isCompleted: draft.ui.isCompleted,
  hasCompletedOnce: draft.ui.hasCompletedOnce,
  editingSection: draft.ui.editingSection,
  savedStrategyId: draft.ui.savedStrategyId,
  buyPriority: draft.buyPriority ?? { ...DEFAULT_BUY_PRIORITY },
});

const toDraftStatus = (block: DataBlock): StrategyLifecycleStatus => {
  if (block.isCompleted) return 'ready';
  if (block.mode === 'preset') return 'ready';
  return 'draft';
};

const toRuleJsonList = (section: keyof StrategyMap, rules: StrategyRuleValue[]): StrategyRuleJson[] => {
  return rules
    .map((rule) => ({ ...rule, expression: rule.expression.trim() }))
    .filter((rule) => rule.expression.length > 0)
    .map((rule, index) => ({
      id: rule.id || `${section}-${index + 1}`,
      section,
      order: index + 1,
      templateCode: rule.templateCode,
      expression: rule.expression,
      params: rule.params.map((param, paramIndex) => ({
        order: param.order > 0 ? param.order : paramIndex + 1,
        key: param.key,
        type: param.type,
        value: param.value,
        unit: param.unit,
      })),
      enabled: rule.enabled,
    }));
};

export const toStrategyWorkspaceJson = (state: StrategyUiState): StrategyWorkspaceJson => {
  const strategies = state.dataBlocks.map((block) => {
    const strategyMap = cloneStrategyMap(state.strategies[block.id] ?? EMPTY_STRATEGY_MAP);
    const rulesBySection = {
      universe: toRuleJsonList('universe', strategyMap.universe),
      entry: toRuleJsonList('entry', strategyMap.entry),
      regime: toRuleJsonList('regime', strategyMap.regime),
      sizing: toRuleJsonList('sizing', strategyMap.sizing),
      exit: toRuleJsonList('exit', strategyMap.exit),
    };

    return {
      id: block.strategyId ?? undefined,
      clientId: block.id,
      name: block.strategyName,
      description: block.summary,
      status: toDraftStatus(block),
      scope: {
        targetMode: block.targetMode,
        universeMarkets: [...block.universeMarkets],
        symbols: block.targets.map((target) => ({ ...target })),
        sectorMajors: [...block.sectorScope.majors],
        sectors: block.sectorScope.sectors.map((sector) => ({ ...sector })),
      },
      buyPriority: { ...block.buyPriority },
      rulesBySection,
      backtestState: state.backtestStateByBlock[block.id] ?? 'none',
      ui: {
        mode: block.mode ?? 'custom',
        isCompleted: Boolean(block.isCompleted),
        hasCompletedOnce: Boolean(block.hasCompletedOnce),
        editingSection: block.editingSection ?? null,
        savedStrategyId: block.savedStrategyId,
      },
    };
  });

  return {
    schemaVersion: 1,
    backtestDefaults: { ...state.backtestParams },
    strategies,
  };
};

export const fromStrategyWorkspaceJson = (workspace: StrategyWorkspaceJson): StrategyUiState => {
  const drafts = workspace.strategies;
  if (drafts.length === 0) {
    return {
      dataBlocks: [
        {
          id: 'strategy-root',
          strategyId: null,
          name: '유니버스(KOSPI)',
          summary: 'Universe: KOSPI',
          strategyName: '새 전략 1',
          targetMode: 'universe',
          universeMarkets: ['KOSPI'],
          targets: [],
          sectorScope: {
            majors: [],
            sectors: [],
          },
          mode: 'custom',
          isCompleted: false,
          hasCompletedOnce: false,
          editingSection: null,
          buyPriority: { ...DEFAULT_BUY_PRIORITY },
        },
      ],
      strategies: { 'strategy-root': cloneStrategyMap(EMPTY_STRATEGY_MAP) },
      backtestStateByBlock: { 'strategy-root': 'none' },
      backtestParams: {
        ...workspace.backtestDefaults,
        startDate: normalizeStartDate(workspace.backtestDefaults.startDate),
        endDate: normalizeStartDate(workspace.backtestDefaults.endDate),
        backtestRangeMode: normalizeBacktestRangeMode(workspace.backtestDefaults.backtestRangeMode),
        rebalanceCycle: normalizeRebalanceCycle(workspace.backtestDefaults.rebalanceCycle),
      },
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
    backtestParams: {
      ...workspace.backtestDefaults,
      startDate: normalizeStartDate(workspace.backtestDefaults.startDate),
      endDate: normalizeStartDate(workspace.backtestDefaults.endDate),
      backtestRangeMode: normalizeBacktestRangeMode(workspace.backtestDefaults.backtestRangeMode),
      rebalanceCycle: normalizeRebalanceCycle(workspace.backtestDefaults.rebalanceCycle),
    },
  };
};
