export type Section = 'universe' | 'entry' | 'regime' | 'sizing' | 'exit';

export type Mode = 'custom' | 'preset';
export type TargetMode = 'universe' | 'symbols';
export type UniverseMarket = 'KOSPI' | 'KOSDAQ' | 'KOSPI200';
export type BuyPriorityDirection = 'DESC' | 'ASC';

export type StrategyBuyPriorityConfig = {
  primaryCode: string | null;
  primaryDirection: BuyPriorityDirection;
  secondaryCode: string | null;
  secondaryDirection: BuyPriorityDirection;
};

export type StrategySectorSelection = {
  sectorMajor: string;
  sector: string;
};

export type StrategySectorScope = {
  majors: string[];
  sectors: StrategySectorSelection[];
};

export type StrategyTarget = {
  symbolId: number;
  code: string;
  name: string;
  market?: string;
  sectorMajor?: string;
  sector?: string;
};

export type DataBlock = {
  id: string;
  strategyId?: number | null;
  name: string;
  summary: string;
  strategyName: string;
  targetMode: TargetMode;
  universeMarkets: UniverseMarket[];
  targets: StrategyTarget[];
  sectorScope: StrategySectorScope;
  mode?: Mode;
  isCompleted?: boolean;
  hasCompletedOnce?: boolean;
  editingSection?: Section | null;
  savedStrategyId?: string;
  buyPriority: StrategyBuyPriorityConfig;
};

export type RuleParamType = 'number' | 'string' | 'boolean';

export type StrategyRuleParamValue = {
  order: number;
  key: string;
  type: RuleParamType;
  value: number | string | boolean;
  unit?: string;
};

export type StrategyRuleValue = {
  id: string;
  section: Section;
  order: number;
  templateCode: string | null;
  expression: string;
  params: StrategyRuleParamValue[];
  enabled: boolean;
};

export type StrategyMap = Record<Section, StrategyRuleValue[]>;

export type SectionMeta = {
  code: string;
  label: string;
  step: number;
};

export type SectionCardTone = {
  shell: string;
  head: string;
  body: string;
  row: string;
  value: string;
  title: string;
  keyLabel: string;
  dotColor: string;
};

export type DataOption = {
  id: string;
  label: string;
  summary: string;
};

export type FilterKind = '유니버스' | '진입조건' | '시장필터' | '리스크관리' | '청산조건';

export type FilterTemplateJson = {
  id: string;
  section: Section;
  kind: FilterKind;
  filterName: string;
  summaryName: string;
  detailDescription: string;
  effectDescription?: string;
  parameterCount: number;
  expression: string;
  isAdjustable?: boolean;
  locked?: boolean;
  defaultEnabled?: boolean;
  exclusiveGroup?: string;
  displayGroupId?: string;
  displayGroupLabel?: string;
  displayGroupDescription?: string;
  /** 파라미터 슬롯별 프리셋 값 목록. presets[0]은 첫 번째 파라미터, presets[1]은 두 번째 등 */
  presets?: string[][];
};

export type FilterSectionSelectionMode = 'choose' | 'required_all' | 'base_plus_optional';

export type FilterSectionPolicyJson = {
  section: Section;
  selectionMode: FilterSectionSelectionMode;
  minSelectable?: number;
  maxSelectable?: number;
};

export type FilterTemplateOption = {
  id: string;
  section: Section;
  kind: FilterKind;
  filterName: string;
  summaryName: string;
  detailDescription: string;
  effectDescription?: string;
  parameterCount: number;
  title: string;
  line: string;
  description: string;
  isAdjustable?: boolean;
  locked?: boolean;
  defaultEnabled?: boolean;
  exclusiveGroup?: string;
  displayGroupId?: string;
  displayGroupLabel?: string;
  displayGroupDescription?: string;
  /** 파라미터 슬롯별 프리셋 값 목록. presets[0]은 line의 첫 번째 숫자, presets[1]은 두 번째 등 */
  presets?: string[][];
};

export type FilterCatalogJson = {
  schemaVersion: number;
  sectionPolicies: FilterSectionPolicyJson[];
  templates: FilterTemplateJson[];
};

export type BuyPriorityTemplateJson = {
  id: string;
  summaryName: string;
  detailDescription: string;
  metricSource: string;
  defaultDirection: BuyPriorityDirection;
  defaultPrimary?: boolean;
  defaultSecondary?: boolean;
  supportedDirections?: BuyPriorityDirection[];
};

export type BuyPriorityTemplateOption = {
  id: string;
  summaryName: string;
  detailDescription: string;
  metricSource: string;
  defaultDirection: BuyPriorityDirection;
  defaultPrimary?: boolean;
  defaultSecondary?: boolean;
  supportedDirections: BuyPriorityDirection[];
};

export type BuyPriorityCatalogJson = {
  schemaVersion: number;
  templates: BuyPriorityTemplateJson[];
};

export type SavedStrategy = {
  id: string;
  name: string;
  description: string;
  sourceDataLabel: string;
  targetMode: TargetMode;
  universeMarkets: UniverseMarket[];
  targets: StrategyTarget[];
  sectorScope: StrategySectorScope;
  buyPriority: StrategyBuyPriorityConfig;
  strategy: StrategyMap;
  backtestState: 'none' | 'done' | 'stale';
  updatedAt: string;
};
