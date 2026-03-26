import {
  BuyPriorityDirection,
  Section,
  StrategySectorSelection,
  StrategyTarget,
  TargetMode,
  UniverseMarket,
} from '@/domains/strategy/types';

export type BacktestState = 'none' | 'done' | 'stale';
export type RebalanceCycle =
  | 'WEEKLY'
  | 'BIWEEKLY'
  | 'SEMI_MONTHLY'
  | 'MONTHLY'
  | 'EVERY_2_MONTHS'
  | 'BIMONTHLY'
  | 'QUARTERLY';

export type BacktestRangeMode = 'ONE_YEAR' | 'FIVE_YEARS';

export type BatchBacktestParams = {
  startDate: string;
  endDate: string;
  backtestRangeMode: BacktestRangeMode;
  fee: string;
  slippage: string;
  capital: string;
  rebalanceCycle: RebalanceCycle;
  maxHoldings: string;
};

export type BacktestRunParams = {
  strategyId: number;
  startDate: string;
  feeRate: number;
  slippageRate: number;
  capital: number;
  rebalanceCycle: RebalanceCycle;
  maxHoldings: number;
  backtestRangeMode: BacktestRangeMode;
};

export type StrategyBacktestTiming = {
  startedAt: string | null;
  finishedAt: string | null;
  elapsedMs: number | null;
};

export type StrategyLifecycleStatus = 'draft' | 'ready' | 'active' | 'paused' | 'archived';
export type RuleParamType = 'number' | 'string' | 'boolean';

export type StrategyRuleParamJson = {
  order: number;
  key: string;
  type: RuleParamType;
  value: number | string | boolean;
  unit?: string;
};

export type StrategyRuleJson = {
  id: string;
  section: Section;
  order: number;
  templateCode: string | null;
  expression: string;
  params: StrategyRuleParamJson[];
  enabled: boolean;
};

export type StrategyScopeJson = {
  targetMode: TargetMode;
  universeMarkets: UniverseMarket[];
  symbols: StrategyTarget[];
  sectorMajors: string[];
  sectors: StrategySectorSelection[];
};

export type StrategyBuyPriorityJson = {
  primaryCode: string | null;
  primaryDirection: BuyPriorityDirection;
  secondaryCode: string | null;
  secondaryDirection: BuyPriorityDirection;
};

export type StrategyUiMetaJson = {
  mode: 'custom' | 'preset';
  isCompleted: boolean;
  hasCompletedOnce: boolean;
  editingSection: Section | null;
  savedStrategyId?: string;
};

export type StrategyDraftJson = {
  id?: number | null;
  clientId: string;
  name: string;
  description: string;
  status: StrategyLifecycleStatus;
  scope: StrategyScopeJson;
  buyPriority: StrategyBuyPriorityJson;
  rulesBySection: Record<Section, StrategyRuleJson[]>;
  backtestState: BacktestState;
  ui: StrategyUiMetaJson;
  kpis?: {
    totalAsset: string;
    dailyReturn: string;
    dailyReturnPercent: number;
    totalReturn: string;
    returnPositive: boolean;
    mdd: string;
    winRate: string;
  };
  config?: {
    maxLeverage: string;
    rebalancePeriod: string;
    targetVolatility: string;
  };
  equityData?: { date: string; value: number }[];
};

export type StrategyWorkspaceJson = {
  schemaVersion: number;
  backtestDefaults: BatchBacktestParams;
  strategies: StrategyDraftJson[];
};
