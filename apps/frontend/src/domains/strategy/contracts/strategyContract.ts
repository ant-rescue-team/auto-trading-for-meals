import {
  BuyPriorityDirection,
  Section,
  StrategySectorMinor,
  StrategyTarget,
  TargetMode,
  UniverseMarket,
} from '@/domains/strategy/types';

export type BacktestState = 'none' | 'done' | 'stale';

export type BatchBacktestParams = {
  startDate: string;
  endDate: string;
  fee: string;
  slippage: string;
  capital: string;
  rebalanceCycle: string;
  maxHoldings: string;
};

export type BacktestRunParams = Omit<BatchBacktestParams, 'endDate'>;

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
  sectorMinors: StrategySectorMinor[];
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
  clientId: string;
  name: string;
  description: string;
  status: StrategyLifecycleStatus;
  scope: StrategyScopeJson;
  buyPriority: StrategyBuyPriorityJson;
  rulesBySection: Record<Section, StrategyRuleJson[]>;
  backtestState: BacktestState;
  ui: StrategyUiMetaJson;
};

export type StrategyWorkspaceJson = {
  schemaVersion: number;
  backtestDefaults: BatchBacktestParams;
  strategies: StrategyDraftJson[];
};
