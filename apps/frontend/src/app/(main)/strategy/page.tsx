'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useRouter, useSearchParams } from 'next/navigation';
import { prefetchSectorHierarchy } from '@/domains/market-data/api/symbolApi';
import { StrategyBuilderTopBar } from '@/domains/strategy/components/StrategyBuilderTopBar';
import { StrategyBuilderWorkspace } from '@/domains/strategy/components/StrategyBuilderWorkspace';
import { StrategyBatchBacktestModal } from '@/domains/strategy/components/StrategyBatchBacktestModal';
import { StrategyBacktestProgressModal } from '@/domains/strategy/components/StrategyBacktestProgressModal';
import { StrategyBacktestResultModal } from '@/domains/strategy/components/StrategyBacktestResultModal';
import { StrategyBacktestHistoryModal } from '@/domains/strategy/components/StrategyBacktestHistoryModal';
import { StrategyOnboardingTutorialModal } from '@/domains/strategy/components/StrategyOnboardingTutorialModal';
import { StrategyTutorialPromptModal } from '@/domains/strategy/components/StrategyTutorialPromptModal';
import {
  cancelStrategyBacktest,
  deleteStrategyBacktest,
  fetchStrategyBacktestHistory,
  requestStrategyBacktest,
  StrategyBacktestHistoryItem,
} from '@/domains/strategy/api/strategyBacktestApi';
import { fetchStrategyBuyPriorityCatalog } from '@/domains/strategy/api/strategyBuyPriorityApi';
import { fetchStrategyFilterCatalog } from '@/domains/strategy/api/strategyFilterTemplateApi';
import { getActiveSessions, TradingSession } from '@/domains/trading/api/tradingApi';
import { completeFirstStart, getMyProfile } from '@/domains/user/api/userApi';
import { useAuthStore } from '@/domains/auth/store/authStore';
import {
  BacktestState,
  BacktestRunParams,
  BatchBacktestParams,
  RebalanceCycle,
  StrategyBacktestTiming,
} from '@/domains/strategy/contracts/strategyContract';
import {
  createEmptyBuyPriorityConfig,
  createEmptyFilterTemplateOptionsBySection,
  createDefaultSectionPolicies,
  emptyStrategy,
  getDefaultBuyPriorityConfig,
  groupFilterTemplateOptionsBySection,
  groupSectionPoliciesBySection,
  mapBuyPriorityTemplates,
  makeId,
  normalizeBuyPriorityConfig,
  sectionMaxFilters,
  sections,
} from '@/domains/strategy/constants';
import {
  deleteStrategy,
  fetchStrategyWorkspace,
  saveStrategyWorkspace,
} from '@/domains/strategy/api/strategyWorkspaceApi';
import {
  DEFAULT_STRATEGY_WORKSPACE,
  fromStrategyWorkspaceJson,
  toStrategyWorkspaceJson,
} from '@/domains/strategy/mappers/strategyWorkspaceMapper';
import {
  DataBlock,
  BuyPriorityTemplateOption,
  FilterSectionPolicyJson,
  FilterTemplateOption,
  SavedStrategy,
  Section,
  StrategyMap,
  StrategyRuleParamValue,
  StrategyRuleValue,
  StrategyTarget,
  UniverseMarket,
} from '@/domains/strategy/types';
import { ChatbotContainer } from '@/domains/strategy/components/chatbot/ChatbotContainer';
import { RecommendedStrategy, ChatbotRule } from '@/domains/strategy/api/chatbotApi';

type DataScope = Pick<DataBlock, 'universeMarkets' | 'sectorScope'>;
const NUMBER_REGEX = /-?\d+(?:\.\d+)?/g;

const MAX_STRATEGY_COUNT = 5;
const TUTORIAL_CREATE_LIMIT_NOTICE = '튜토리얼을 시작하려면 전략을 하나 지워주세요!';
const BACKTEST_RETURN_STATE_KEY = 'strategy-backtest-return';
const CONCURRENT_BACKTEST_NOTICE =
  '백테스트는 동시에 2개 이상 실행할 수 없습니다. 진행 중인 백테스트를 완료하거나 취소한 뒤 다시 시도해 주세요.';
const DEFAULT_UNIVERSE_MARKETS: UniverseMarket[] = ['KOSPI'];
const INITIAL_STRATEGY_STATE = fromStrategyWorkspaceJson(DEFAULT_STRATEGY_WORKSPACE);
const INITIAL_SELECTED_DATA_ID = INITIAL_STRATEGY_STATE.dataBlocks[0]?.id ?? null;
const ZERO_SECTION_COUNTS: Record<Section, number> = {
  universe: 0,
  entry: 0,
  regime: 0,
  sizing: 0,
  exit: 0,
};
const REBALANCE_CYCLE_LABELS: Record<RebalanceCycle, string> = {
  WEEKLY: '1주',
  BIWEEKLY: '2주(BIWEEKLY)',
  SEMI_MONTHLY: '반월(2주)',
  MONTHLY: '1개월',
  EVERY_2_MONTHS: '2개월(격월)',
  BIMONTHLY: '2개월(격월)',
  QUARTERLY: '3개월',
};
const COMPLETED_BACKTEST_STATUSES = new Set(['COMPLETED', 'SUCCESS', 'SUCCEEDED', 'PREPARED']);

const resolveBacktestRunErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;
    const rawMessage = error.response?.data?.error?.message;
    if (
      status === 409 ||
      code === 'strategy_004' ||
      code === 'strategy_007' ||
      (typeof rawMessage === 'string' && rawMessage.includes('이미 실행 중'))
    ) {
      return CONCURRENT_BACKTEST_NOTICE;
    }
    return rawMessage || '백테스트 요청에 실패했습니다.';
  }
  return '백테스트 요청에 실패했습니다.';
};

const normalizeUniverseMarketsForCache = (markets: UniverseMarket[]): UniverseMarket[] =>
  [...new Set(markets)].sort() as UniverseMarket[];

const prefetchStrategyScopeHierarchy = (blocks: DataBlock[]) => {
  const uniqueUniverseSet = new Map<string, UniverseMarket[]>();

  blocks.forEach((block) => {
    const normalized = normalizeUniverseMarketsForCache(block.universeMarkets);
    if (normalized.length === 0) return;
    const key = normalized.join(',');
    if (!uniqueUniverseSet.has(key)) {
      uniqueUniverseSet.set(key, normalized);
    }
  });

  if (uniqueUniverseSet.size === 0) {
    const fallback = normalizeUniverseMarketsForCache(DEFAULT_UNIVERSE_MARKETS);
    uniqueUniverseSet.set(fallback.join(','), fallback);
  }

  uniqueUniverseSet.forEach((universes) => {
    void prefetchSectorHierarchy({ universes });
  });
};

const cloneTargets = (targets: StrategyTarget[]): StrategyTarget[] =>
  targets.map((item) => ({
    symbolId: item.symbolId,
    code: item.code,
    name: item.name,
    market: item.market,
    sectorMajor: item.sectorMajor,
    sector: item.sector,
  }));

const cloneSectorScope = (scope: DataBlock['sectorScope']): DataBlock['sectorScope'] => ({
  majors: [...scope.majors],
  sectors: scope.sectors.map((item) => ({ ...item })),
});

const normalizeDataBlockBuyPriority = (
  block: DataBlock,
  options: BuyPriorityTemplateOption[],
): DataBlock => ({
  ...block,
  buyPriority:
    options.length > 0
      ? normalizeBuyPriorityConfig(block.buyPriority, options)
      : createEmptyBuyPriorityConfig(),
});

const extractNumbers = (line: string): string[] => {
  NUMBER_REGEX.lastIndex = 0;
  const matches = line.match(NUMBER_REGEX);
  return matches ? [...matches] : [];
};

const toNumericComparable = (raw: string): number | null => {
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
};

const equalsNumericToken = (left: string, right: string): boolean => {
  const l = toNumericComparable(left);
  const r = toNumericComparable(right);
  if (l != null && r != null) {
    return Math.abs(l - r) < 1e-9;
  }
  return left.trim() === right.trim();
};

const resolveTemplateParamIndices = (line: string, option: FilterTemplateOption): number[] => {
  const parameterCount = Math.max(0, option.parameterCount ?? 0);
  if (parameterCount === 0) return [];
  const numbers = extractNumbers(line);
  if (
    parameterCount === 1 &&
    (option.id === 'risk-market-breadth-ma60' || option.id === 'risk-market-breadth-ma20')
  ) {
    return numbers.length > 0 ? [numbers.length - 1] : [-1];
  }
  const usedIndexes = new Set<number>();
  const pickedIndexes: Array<number | null> = Array.from({ length: parameterCount }, () => null);

  for (let slotIndex = 0; slotIndex < parameterCount; slotIndex += 1) {
    const presets = option.presets?.[slotIndex] ?? [];
    if (presets.length === 0) continue;
    for (let numberIndex = 0; numberIndex < numbers.length; numberIndex += 1) {
      if (usedIndexes.has(numberIndex)) continue;
      const candidate = numbers[numberIndex];
      const matched = presets.some((preset) => equalsNumericToken(candidate, preset));
      if (!matched) continue;
      pickedIndexes[slotIndex] = numberIndex;
      usedIndexes.add(numberIndex);
      break;
    }
  }

  for (let slotIndex = 0; slotIndex < parameterCount; slotIndex += 1) {
    if (pickedIndexes[slotIndex] != null) continue;
    const fallback = numbers.findIndex((_, index) => !usedIndexes.has(index));
    if (fallback >= 0) {
      pickedIndexes[slotIndex] = fallback;
      usedIndexes.add(fallback);
    }
  }

  return pickedIndexes.map((index) => (index == null ? -1 : index));
};

const injectTemplateParameters = (
  line: string,
  option: FilterTemplateOption,
  parameters: string[],
): string => {
  const paramIndices = resolveTemplateParamIndices(line, option);
  let matchIndex = 0;
  return line.replace(/-?\d+(?:\.\d+)?/g, (match) => {
    const slotIndex = paramIndices.indexOf(matchIndex);
    matchIndex += 1;
    if (slotIndex >= 0 && slotIndex < parameters.length) {
      return parameters[slotIndex];
    }
    return match;
  });
};

const extractTemplateParamTokens = (
  expression: string,
  option?: FilterTemplateOption,
): string[] => {
  const numbers = extractNumbers(expression);
  if (!option) return numbers;

  const slotCount = Math.max(0, option.parameterCount ?? 0);
  if (slotCount === 0) return [];

  const usedIndexes = new Set<number>();
  const picked: Array<string | null> = Array.from({ length: slotCount }, () => null);

  for (let slotIndex = 0; slotIndex < slotCount; slotIndex += 1) {
    const presets = option.presets?.[slotIndex] ?? [];
    if (presets.length === 0) continue;

    for (let numberIndex = 0; numberIndex < numbers.length; numberIndex += 1) {
      if (usedIndexes.has(numberIndex)) continue;
      const candidate = numbers[numberIndex];
      const matched = presets.some((preset) => equalsNumericToken(candidate, preset));
      if (!matched) continue;
      picked[slotIndex] = candidate;
      usedIndexes.add(numberIndex);
      break;
    }
  }

  const remaining = numbers.filter((_, index) => !usedIndexes.has(index));
  for (let slotIndex = 0; slotIndex < slotCount; slotIndex += 1) {
    if (picked[slotIndex] != null) continue;
    const fallback = remaining.shift();
    if (fallback != null) {
      picked[slotIndex] = fallback;
      continue;
    }
    const presetFallback = option.presets?.[slotIndex]?.[0];
    picked[slotIndex] = presetFallback ?? '0';
  }

  return picked.filter((value): value is string => value != null);
};

const normalizeExpressionPattern = (line: string): string =>
  line.replace(/-?\d+(?:\.\d+)?/g, '#').replace(/\s+/g, '');

const cloneRule = (rule: StrategyRuleValue): StrategyRuleValue => ({
  ...rule,
  params: rule.params.map((param) => ({ ...param })),
});

const cloneRuleParamsFromExpression = (
  expression: string,
  option?: FilterTemplateOption,
): StrategyRuleParamValue[] =>
  extractTemplateParamTokens(expression, option).map((value, index) => ({
    order: index + 1,
    key: `param${index + 1}`,
    type: 'number',
    value: Number(value),
  }));

const createRuleFromTemplate = (
  section: Section,
  option: FilterTemplateOption,
  expression = option.line,
): StrategyRuleValue => ({
  id: `${section}-${option.id}`,
  section,
  order: 0,
  templateCode: option.id,
  expression,
  params: cloneRuleParamsFromExpression(expression, option),
  enabled: true,
});

const matchTemplateOption = (
  rule: StrategyRuleValue,
  options: FilterTemplateOption[],
): FilterTemplateOption | undefined => {
  if (rule.templateCode) {
    const byCode = options.find((option) => option.id === rule.templateCode);
    if (byCode) return byCode;
  }
  const pattern = normalizeExpressionPattern(rule.expression);
  return options.find((option) => normalizeExpressionPattern(option.line) === pattern);
};

const normalizeSectionRules = (
  section: Section,
  rules: StrategyRuleValue[],
  options: FilterTemplateOption[],
): StrategyRuleValue[] =>
  rules
    .map((rule, index) => {
      const matchedOption = matchTemplateOption(rule, options);
      return {
        ...cloneRule(rule),
        id: rule.id || `${section}-${matchedOption?.id ?? index + 1}`,
        section,
        order: rule.order > 0 ? rule.order : index + 1,
        templateCode: rule.templateCode ?? matchedOption?.id ?? null,
        params:
          rule.params.length > 0
            ? rule.params.map((param) => ({ ...param }))
            : cloneRuleParamsFromExpression(rule.expression, matchedOption),
        enabled: rule.enabled ?? true,
      };
    })
    .sort((left, right) => left.order - right.order);

const enrichAiSectionRules = (
  section: Section,
  aiRules: StrategyRuleValue[],
  options: FilterTemplateOption[],
  policy?: FilterSectionPolicyJson,
): StrategyRuleValue[] => {
  const normalizedAiRules = normalizeSectionRules(section, aiRules, options);
  const maxSelectable = Math.min(
    sectionMaxFilters[section],
    policy?.maxSelectable ?? sectionMaxFilters[section],
  );
  const minSelectable = Math.min(Math.max(0, policy?.minSelectable ?? 0), maxSelectable);
  const optionById = new Map(options.map((option) => [option.id, option]));

  const picked: StrategyRuleValue[] = [];
  const pickedTemplateCodes = new Set<string>();
  const pickedExclusiveGroups = new Set<string>();

  const tryPickRule = (rule: StrategyRuleValue): boolean => {
    if (picked.length >= maxSelectable) {
      return false;
    }

    const templateCode = rule.templateCode ?? null;
    if (templateCode) {
      if (pickedTemplateCodes.has(templateCode)) {
        return false;
      }
      const option = optionById.get(templateCode);
      const exclusiveGroup = option?.exclusiveGroup ?? null;
      if (exclusiveGroup && pickedExclusiveGroups.has(exclusiveGroup)) {
        return false;
      }
      pickedTemplateCodes.add(templateCode);
      if (exclusiveGroup) {
        pickedExclusiveGroups.add(exclusiveGroup);
      }
    }

    picked.push({
      ...rule,
      section,
      order: picked.length + 1,
    });
    return true;
  };

  const tryPickTemplate = (option: FilterTemplateOption) => {
    const baseRule = createRuleFromTemplate(section, option);
    void tryPickRule(baseRule);
  };

  normalizedAiRules.forEach((rule) => {
    void tryPickRule(rule);
  });

  options
    .filter((option) => option.locked)
    .forEach((option) => {
      tryPickTemplate(option);
    });

  options
    .filter((option) => option.defaultEnabled && !option.locked)
    .forEach((option) => {
      tryPickTemplate(option);
    });

  if (picked.length < minSelectable) {
    options.forEach((option) => {
      if (picked.length >= minSelectable) return;
      tryPickTemplate(option);
    });
  }

  return picked
    .slice(0, maxSelectable)
    .map((rule, index) => ({
      ...rule,
      order: index + 1,
    }));
};

const applyCatalogDefaultsToStrategyMap = (
  source: StrategyMap,
  optionsBySection: Record<Section, FilterTemplateOption[]>,
  sectionsToMaterialize: Section[] = sections,
  options?: { includeDefaultEnabled?: boolean },
): StrategyMap => {
  const includeDefaultEnabled = options?.includeDefaultEnabled ?? false;
  const next = cloneStrategyMap(source);

  sectionsToMaterialize.forEach((section) => {
    const options = optionsBySection[section] ?? [];
    const existing = normalizeSectionRules(section, next[section], options);
    const byTemplateCode = new Map(
      existing
        .filter((rule) => rule.templateCode)
        .map((rule) => [rule.templateCode as string, rule]),
    );

    options
      .filter((option) => option.locked || (includeDefaultEnabled && option.defaultEnabled))
      .forEach((option) => {
        if (!byTemplateCode.has(option.id)) {
          existing.push(createRuleFromTemplate(section, option));
        }
      });

    const optionOrder = new Map(options.map((option, index) => [option.id, index]));
    next[section] = existing
      .map((rule, index) => ({ ...rule, order: index + 1 }))
      .sort((left, right) => {
        const leftIndex = left.templateCode
          ? (optionOrder.get(left.templateCode) ?? Number.MAX_SAFE_INTEGER)
          : Number.MAX_SAFE_INTEGER;
        const rightIndex = right.templateCode
          ? (optionOrder.get(right.templateCode) ?? Number.MAX_SAFE_INTEGER)
          : Number.MAX_SAFE_INTEGER;
        if (leftIndex !== rightIndex) return leftIndex - rightIndex;
        return left.order - right.order;
      })
      .map((rule, index) => ({ ...rule, order: index + 1 }));
  });

  return next;
};

const summarizeDataScope = (scope: DataScope): string => {
  const marketText = `유니버스(${scope.universeMarkets.join(', ') || '미선택'})`;
  if (scope.sectorScope.sectors.length > 0) {
    return `${marketText} · 업종 ${scope.sectorScope.sectors.length}개`;
  }
  if (scope.sectorScope.majors.length > 0) {
    return `${marketText} · 업종 대분류 ${scope.sectorScope.majors.length}개`;
  }
  return marketText;
};

const serializeDataScope = (scope: DataScope): string => {
  const marketText = `유니버스: ${scope.universeMarkets.join(', ')}`;
  if (scope.sectorScope.sectors.length > 0) {
    return `${marketText} · 업종 ${scope.sectorScope.sectors.length}개`;
  }
  if (scope.sectorScope.majors.length > 0) {
    return `${marketText} · 업종 대분류 ${scope.sectorScope.majors.length}개`;
  }
  return `${marketText} · 업종 전체`;
};

const hasConfiguredTargets = (scope: DataScope): boolean => {
  return scope.universeMarkets.length > 0;
};

const cloneStrategyMap = (source: StrategyMap): StrategyMap => ({
  universe: source.universe.map(cloneRule),
  entry: source.entry.map(cloneRule),
  exit: source.exit.map(cloneRule),
  regime: source.regime.map(cloneRule),
  sizing: source.sizing.map(cloneRule),
});

const toSingleLineStrategyMap = (source: StrategyMap): StrategyMap => ({
  universe: source.universe.length > 0 ? [cloneRule(source.universe[0])] : [],
  entry: source.entry.length > 0 ? [cloneRule(source.entry[0])] : [],
  regime: source.regime.length > 0 ? [cloneRule(source.regime[0])] : [],
  sizing: source.sizing.length > 0 ? [cloneRule(source.sizing[0])] : [],
  exit: source.exit.length > 0 ? [cloneRule(source.exit[0])] : [],
});

const isBacktestOwnedStrategyLine = (rule: StrategyRuleValue): boolean =>
  /^최대보유종목수\s*=/.test(rule.expression.trim());

const sanitizeBacktestOwnedLines = (source: StrategyMap): StrategyMap => ({
  universe: source.universe.filter((rule) => !isBacktestOwnedStrategyLine(rule)).map(cloneRule),
  entry: source.entry.filter((rule) => !isBacktestOwnedStrategyLine(rule)).map(cloneRule),
  regime: source.regime.filter((rule) => !isBacktestOwnedStrategyLine(rule)).map(cloneRule),
  sizing: source.sizing.filter((rule) => !isBacktestOwnedStrategyLine(rule)).map(cloneRule),
  exit: (() => {
    const sanitizedEntry = source.entry
      .filter((rule) => !isBacktestOwnedStrategyLine(rule))
      .map(cloneRule);
    const hasBreakoutEntry = sanitizedEntry.some(
      (rule) => rule.templateCode === 'ranking-breakout-confirmation',
    );
    return source.exit
      .filter((rule) => !isBacktestOwnedStrategyLine(rule))
      .filter((rule) => hasBreakoutEntry || rule.templateCode !== 'exit-breakout-failure')
      .map(cloneRule);
  })(),
});

const isSectionSatisfied = (
  rules: StrategyRuleValue[],
  policy: FilterSectionPolicyJson | undefined,
): boolean => {
  const selected = rules.length;
  const minSelectable = policy?.minSelectable ?? 0;
  const maxSelectable = policy?.maxSelectable ?? Number.MAX_SAFE_INTEGER;
  return selected >= minSelectable && selected <= maxSelectable;
};

function StrategyBuilderPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [dataBlocks, setDataBlocks] = useState<DataBlock[]>(INITIAL_STRATEGY_STATE.dataBlocks);
  const [strategies, setStrategies] = useState<Record<string, StrategyMap>>(
    INITIAL_STRATEGY_STATE.strategies,
  );
  const [backtestStateByBlock, setBacktestStateByBlock] = useState<Record<string, BacktestState>>(
    INITIAL_STRATEGY_STATE.backtestStateByBlock,
  );
  const [savedStrategies] = useState<SavedStrategy[]>([]);
  const { user, setUser } = useAuthStore();

  const [selectedDataId, setSelectedDataId] = useState<string | null>(INITIAL_SELECTED_DATA_ID);
  const [activeItem, setActiveItem] = useState<Section | null>('universe');
  const [isBatchBacktestOpen, setIsBatchBacktestOpen] = useState(false);
  const [isBatchBacktestSubmitting, setIsBatchBacktestSubmitting] = useState(false);
  const [isBacktestCanceling, setIsBacktestCanceling] = useState(false);
  const [progressBacktestId, setProgressBacktestId] = useState<string | null>(null);
  const [progressStrategyLabel, setProgressStrategyLabel] = useState<string | null>(null);
  const [progressBacktestTiming, setProgressBacktestTiming] = useState<StrategyBacktestTiming | null>(
    null,
  );
  const [progressBacktestParams, setProgressBacktestParams] = useState<BacktestRunParams | null>(null);
  const [resultBacktestId, setResultBacktestId] = useState<string | null>(null);
  const [resultStrategyLabel, setResultStrategyLabel] = useState<string | null>(null);
  const [resultBacktestTiming, setResultBacktestTiming] = useState<StrategyBacktestTiming | null>(
    null,
  );
  const [resultBacktestDateRange, setResultBacktestDateRange] = useState<{
    startDate: string | null;
    endDate: string | null;
  } | null>(null);
  const [resultBacktestParams, setResultBacktestParams] = useState<BacktestRunParams | null>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyStrategyLabel, setHistoryStrategyLabel] = useState<string | null>(null);
  const [historyRecords, setHistoryRecords] = useState<StrategyBacktestHistoryItem[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyActionBacktestId, setHistoryActionBacktestId] = useState<string | null>(null);
  const [historyActionType, setHistoryActionType] = useState<'cancel' | 'delete' | null>(null);
  const [lastBatchRunSummary, setLastBatchRunSummary] = useState<string | null>(null);
  const [strategyLimitNotice, setStrategyLimitNotice] = useState<string | null>(null);
  const [backtestParams, setBacktestParams] = useState<BatchBacktestParams>(
    INITIAL_STRATEGY_STATE.backtestParams,
  );
  const [filterTemplateOptionsBySection, setFilterTemplateOptionsBySection] = useState<
    Record<Section, FilterTemplateOption[]>
  >(createEmptyFilterTemplateOptionsBySection());
  const [buyPriorityOptions, setBuyPriorityOptions] = useState<BuyPriorityTemplateOption[]>([]);
  const [sectionPolicies, setSectionPolicies] = useState<Record<Section, FilterSectionPolicyJson>>(
    createDefaultSectionPolicies(),
  );
  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState(true);
  const [isWorkspacePersisting, setIsWorkspacePersisting] = useState(false);
  const [workspaceSyncNotice, setWorkspaceSyncNotice] = useState<string | null>(null);
  const [activeTradingSessions, setActiveTradingSessions] = useState<TradingSession[]>([]);
  const [isTutorialPromptOpen, setIsTutorialPromptOpen] = useState(false);
  const [isTutorialDecisionSubmitting, setIsTutorialDecisionSubmitting] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isTutorialWaitingCreate, setIsTutorialWaitingCreate] = useState(false);
  const [tutorialDataId, setTutorialDataId] = useState<string | null>(null);

  const viewportRefMap = useRef<Record<string, HTMLDivElement | null>>({});
  const selectedDataIdRef = useRef<string | null>(INITIAL_SELECTED_DATA_ID);
  const restoredBacktestKeyRef = useRef<string | null>(null);
  const historyFetchSequenceRef = useRef(0);

  const selectedData = useMemo(
    () => dataBlocks.find((item) => item.id === selectedDataId) ?? null,
    [dataBlocks, selectedDataId],
  );
  const canUseSidebar = Boolean(selectedData && selectedData.mode === 'custom');
  const isSidebarOpen = canUseSidebar;
  const activeSection: Section | null = activeItem;
  const canvasZoom = 1;

  const effectiveStrategies = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(strategies).map(([dataId, map]) => [
          dataId,
          sanitizeBacktestOwnedLines(map),
        ]),
      ) as Record<string, StrategyMap>,
    [strategies],
  );

  const canCreateDataBlock = dataBlocks.length < MAX_STRATEGY_COUNT;

  const visibleBlocks = dataBlocks;
  const activeModesByStrategyId = useMemo(() => {
    const next = new Map<number, Set<'PAPER' | 'LIVE'>>();
    activeTradingSessions.forEach((session) => {
      if (session.strategyId == null) return;
      if (session.status !== 'RUNNING' && session.status !== 'PAUSED') return;
      const mode = session.tradingMode === 'LIVE' ? 'LIVE' : 'PAPER';
      if (!next.has(session.strategyId)) {
        next.set(session.strategyId, new Set([mode]));
        return;
      }
      next.get(session.strategyId)?.add(mode);
    });
    return next;
  }, [activeTradingSessions]);
  const lockedStrategyInfoByDataId = useMemo(() => {
    const next: Record<string, { modes: string[] }> = {};
    dataBlocks.forEach((block) => {
      if (block.strategyId == null) return;
      const modes = activeModesByStrategyId.get(block.strategyId);
      if (!modes || modes.size === 0) return;
      next[block.id] = { modes: Array.from(modes).sort() };
    });
    return next;
  }, [activeModesByStrategyId, dataBlocks]);
  const isBlockLocked = useCallback(
    (dataId: string) => Boolean(lockedStrategyInfoByDataId[dataId]),
    [lockedStrategyInfoByDataId],
  );

  useEffect(() => {
    let restoreFrom = searchParams.get('restoreFrom');
    let restoreBacktestId = searchParams.get('restoreBacktestId');
    let restoreStrategyLabel = searchParams.get('restoreStrategyLabel');

    if (!restoreBacktestId && typeof window !== 'undefined') {
      const rawRestoreState = window.sessionStorage.getItem(BACKTEST_RETURN_STATE_KEY);
      if (rawRestoreState) {
        try {
          const parsed = JSON.parse(rawRestoreState) as {
            restoreFrom?: string;
            restoreBacktestId?: string;
            restoreStrategyLabel?: string | null;
          };
          if (parsed.restoreBacktestId) {
            restoreFrom = parsed.restoreFrom ?? 'market-data-backtest';
            restoreBacktestId = parsed.restoreBacktestId;
            restoreStrategyLabel = parsed.restoreStrategyLabel ?? null;
          }
        } catch {
          // Ignore malformed session payload and continue default flow
        }
      }
    }

    if (restoreFrom !== 'market-data-backtest' || !restoreBacktestId) {
      return;
    }

    const restoreKey = `${restoreFrom}:${restoreBacktestId}`;
    if (restoredBacktestKeyRef.current === restoreKey) {
      return;
    }

    restoredBacktestKeyRef.current = restoreKey;
    setResultBacktestId(restoreBacktestId);
    setResultStrategyLabel(restoreStrategyLabel);
    setResultBacktestTiming(null);
    setResultBacktestDateRange(null);
    setResultBacktestParams(null);

    // If we came from query params, clean up the URL to keep it pretty
    if (searchParams.get('restoreBacktestId')) {
      router.replace('/strategy');
    }
  }, [searchParams, router]);

  // Sync modal state to sessionStorage for persistence across sidebar navigations
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (resultBacktestId) {
      const state = {
        restoreFrom: 'market-data-backtest',
        restoreBacktestId: resultBacktestId,
        restoreStrategyLabel: resultStrategyLabel,
      };
      window.sessionStorage.setItem(BACKTEST_RETURN_STATE_KEY, JSON.stringify(state));
    }
  }, [resultBacktestId, resultStrategyLabel]);

  useEffect(() => {
    let isMounted = true;

    const loadWorkspace = async () => {
      setIsWorkspaceLoading(true);
      try {
        const [workspace, catalog, buyPriorityCatalog, sessions] = await Promise.all([
          fetchStrategyWorkspace(),
          fetchStrategyFilterCatalog().catch(() => null),
          fetchStrategyBuyPriorityCatalog().catch(() => null),
          getActiveSessions().catch(() => [] as TradingSession[]),
        ]);
        if (!isMounted) return;

        const resolvedWorkspace = workspace ?? DEFAULT_STRATEGY_WORKSPACE;
        const loadedState = fromStrategyWorkspaceJson(resolvedWorkspace);
        const nextTemplateOptionsBySection = catalog
          ? groupFilterTemplateOptionsBySection(catalog.templates)
          : createEmptyFilterTemplateOptionsBySection();
        const nextBuyPriorityOptions = mapBuyPriorityTemplates(buyPriorityCatalog);
        const nextSectionPolicies = catalog
          ? groupSectionPoliciesBySection(catalog.sectionPolicies)
          : createDefaultSectionPolicies();
        const isBootstrapWorkspace = !workspace || (workspace?.strategies?.length ?? 0) === 0;

        const nextStrategies = Object.fromEntries(
          Object.entries(loadedState.strategies).map(([dataId, strategy]) => {
            const baseStrategy = cloneStrategyMap(strategy);
            const normalizedStrategy = isBootstrapWorkspace
              ? applyCatalogDefaultsToStrategyMap(
                  baseStrategy,
                  nextTemplateOptionsBySection,
                  sections,
                  { includeDefaultEnabled: true },
                )
              : baseStrategy;
            return [dataId, normalizedStrategy];
          }),
        ) as Record<string, StrategyMap>;

        setDataBlocks(
          loadedState.dataBlocks.map((block) =>
            normalizeDataBlockBuyPriority(block, nextBuyPriorityOptions),
          ),
        );
        setStrategies(nextStrategies);
        setBacktestStateByBlock(loadedState.backtestStateByBlock);
        setBacktestParams(loadedState.backtestParams);
        setFilterTemplateOptionsBySection(nextTemplateOptionsBySection);
        setBuyPriorityOptions(nextBuyPriorityOptions);
        setSectionPolicies(nextSectionPolicies);
        setActiveTradingSessions(sessions);
        setSelectedDataId(loadedState.dataBlocks[0]?.id ?? null);
        setActiveItem(loadedState.dataBlocks.length > 0 ? 'universe' : null);
        prefetchStrategyScopeHierarchy(loadedState.dataBlocks);

        if (!workspace) {
          setWorkspaceSyncNotice('저장된 전략이 없어 기본 워크스페이스를 불러왔습니다.');
        } else if (!catalog) {
          setWorkspaceSyncNotice('필터 템플릿을 불러오지 못해 전략 필터 목록이 비어 있습니다.');
        } else {
          setWorkspaceSyncNotice(null);
        }
      } catch {
        if (!isMounted) return;
        setWorkspaceSyncNotice('워크스페이스를 불러오지 못해 기본 상태로 시작합니다.');
        setFilterTemplateOptionsBySection(createEmptyFilterTemplateOptionsBySection());
        setBuyPriorityOptions([]);
        setSectionPolicies(createDefaultSectionPolicies());
        prefetchStrategyScopeHierarchy(INITIAL_STRATEGY_STATE.dataBlocks);
      } finally {
        if (!isMounted) return;
        setIsWorkspaceLoading(false);
      }
    };

    void loadWorkspace();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (typeof user?.firstStart === 'boolean') {
      return;
    }
    getMyProfile()
      .then((profile) => {
        setUser(profile);
      })
      .catch(() => {
        // no-op
      });
  }, [setUser, user?.firstStart]);

  useEffect(() => {
    if (isWorkspaceLoading) {
      return;
    }
    if (!user?.firstStart) {
      return;
    }
    const hasTemplateCatalog = sections.some(
      (section) => (filterTemplateOptionsBySection[section] ?? []).length > 0,
    );
    if (!hasTemplateCatalog) {
      return;
    }
    setIsTutorialPromptOpen(true);
  }, [filterTemplateOptionsBySection, isWorkspaceLoading, user?.firstStart]);

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const sessions = await getActiveSessions();
        if (!alive) return;
        setActiveTradingSessions(sessions);
      } catch {
        // no-op
      }
    };
    const timerId = window.setInterval(() => {
      void refresh();
    }, 15000);
    return () => {
      alive = false;
      window.clearInterval(timerId);
    };
  }, []);

  const persistWorkspace = useCallback(
    async (nextDataBlocks: DataBlock[], options?: { failureNotice?: string }) => {
      if (isWorkspacePersisting) {
        return false;
      }
      setIsWorkspacePersisting(true);
      try {
        const payload = toStrategyWorkspaceJson({
          dataBlocks: nextDataBlocks,
          strategies: effectiveStrategies,
          backtestStateByBlock,
          backtestParams,
        });
        const savedWorkspace = await saveStrategyWorkspace(payload);
        const savedState = fromStrategyWorkspaceJson(savedWorkspace);
        const strategyIdByClientId = new Map(
          savedState.dataBlocks.map((block) => [block.id, block.strategyId ?? null]),
        );

        setDataBlocks((prev) =>
          prev.map((block) => {
            const nextStrategyId = strategyIdByClientId.get(block.id) ?? block.strategyId ?? null;
            if (nextStrategyId === (block.strategyId ?? null)) {
              return block;
            }
            return {
              ...block,
              strategyId: nextStrategyId,
            };
          }),
        );

        return true;
      } catch {
        setWorkspaceSyncNotice(
          options?.failureNotice ?? '완료 저장에 실패했습니다. 다시 시도해 주세요.',
        );
        return false;
      } finally {
        setIsWorkspacePersisting(false);
      }
    },
    [effectiveStrategies, backtestStateByBlock, backtestParams, isWorkspacePersisting],
  );

  useEffect(() => {
    selectedDataIdRef.current = selectedDataId;
  }, [selectedDataId]);

  useEffect(() => {
    if (isWorkspaceLoading || !selectedDataId || !activeItem || selectedData?.mode !== 'custom') {
      return;
    }

    setStrategies((prev) => {
      const currentStrategy = cloneStrategyMap(prev[selectedDataId] ?? emptyStrategy());
      const nextStrategy = applyCatalogDefaultsToStrategyMap(
        currentStrategy,
        filterTemplateOptionsBySection,
        [activeItem],
      );
      const currentSignature = currentStrategy[activeItem]
        .map((rule) => `${rule.templateCode ?? ''}:${rule.expression}`)
        .join('|');
      const nextSignature = nextStrategy[activeItem]
        .map((rule) => `${rule.templateCode ?? ''}:${rule.expression}`)
        .join('|');
      if (currentSignature === nextSignature) {
        return prev;
      }
      return { ...prev, [selectedDataId]: nextStrategy };
    });
  }, [
    activeItem,
    filterTemplateOptionsBySection,
    isWorkspaceLoading,
    selectedData,
    selectedDataId,
  ]);

  const setViewportRef = useCallback((dataId: string, el: HTMLDivElement | null) => {
    viewportRefMap.current[dataId] = el;
  }, []);

  const focusSectionInCanvas = useCallback(
    (dataId: string, section: Section, align: 'center' | 'end' = 'center'): boolean => {
      const boardRoot = document.querySelector(
        '[data-tutorial-id="strategy-board-root"]',
      ) as HTMLElement | null;
      const sectionCard = document.querySelector(
        `[data-tutorial-id="strategy-section-${section}"]`,
      ) as HTMLElement | null;
      if (boardRoot && sectionCard) {
        const boardRect = boardRoot.getBoundingClientRect();
        const cardRect = sectionCard.getBoundingClientRect();
        const viewportPadding = 12;

        if (align === 'end') {
          const overflowBottom = cardRect.bottom - boardRect.bottom + viewportPadding;
          if (overflowBottom > 0) {
            boardRoot.scrollBy({ top: overflowBottom, behavior: 'smooth' });
          }
          const overflowTop = boardRect.top + viewportPadding - cardRect.top;
          if (overflowTop > 0) {
            boardRoot.scrollBy({ top: -overflowTop, behavior: 'smooth' });
          }
        } else {
          const targetTop =
            boardRoot.scrollTop +
            (cardRect.top - boardRect.top) -
            (boardRoot.clientHeight - cardRect.height) / 2;
          boardRoot.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        }
        return true;
      }

      const viewport = viewportRefMap.current[dataId];
      const node = viewport?.querySelector(
        `[data-node-section="${section}"]`,
      ) as HTMLElement | null;
      if (!viewport || !node) return false;
      const targetLeft =
        node.offsetLeft * canvasZoom - (viewport.clientWidth - node.offsetWidth * canvasZoom) / 2;
      const targetTop =
        node.offsetTop * canvasZoom - (viewport.clientHeight - node.offsetHeight * canvasZoom) / 2;
      viewport.scrollTo({
        left: Math.max(0, targetLeft),
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
      return true;
    },
    [canvasZoom],
  );

  const focusSectionInCanvasWithRetry = useCallback(
    (
      dataId: string,
      section: Section,
      align: 'center' | 'end' = 'center',
      retries = 3,
    ) => {
      let remaining = retries;
      const tryFocus = () => {
        const didFocus = focusSectionInCanvas(dataId, section, align);
        if (didFocus || remaining <= 0) return;
        remaining -= 1;
        window.requestAnimationFrame(tryFocus);
      };
      tryFocus();
    },
    [focusSectionInCanvas],
  );

  const appendNewDataBlock = useCallback(
    (limitNotice: string): string | null => {
      if (dataBlocks.length >= MAX_STRATEGY_COUNT) {
        setStrategyLimitNotice(limitNotice);
        return null;
      }

      const id = `strategy-${makeId()}`;
      const scope: DataScope = {
        universeMarkets: [...DEFAULT_UNIVERSE_MARKETS],
        sectorScope: { majors: [], sectors: [] },
      };
      setDataBlocks((prev) => [
        ...prev,
        {
          id,
          strategyId: null,
          name: summarizeDataScope(scope),
          summary: `Universe: ${scope.universeMarkets.join(', ')} · Rebalance: ${REBALANCE_CYCLE_LABELS[backtestParams.rebalanceCycle]} · Max holdings: ${backtestParams.maxHoldings}`,
          strategyName: `새 전략 ${prev.length + 1}`,
          targetMode: 'universe',
          universeMarkets: scope.universeMarkets,
          targets: [],
          sectorScope: cloneSectorScope(scope.sectorScope),
          mode: 'custom',
          isCompleted: false,
          hasCompletedOnce: false,
          editingSection: null,
          buyPriority:
            buyPriorityOptions.length > 0
              ? getDefaultBuyPriorityConfig(buyPriorityOptions)
              : createEmptyBuyPriorityConfig(),
        },
      ]);
      setStrategies((prev) => ({
        ...prev,
        [id]: applyCatalogDefaultsToStrategyMap(
          emptyStrategy(),
          filterTemplateOptionsBySection,
          sections,
          { includeDefaultEnabled: true },
        ),
      }));
      setBacktestStateByBlock((prev) => ({ ...prev, [id]: 'none' }));
      setSelectedDataId(id);
      setActiveItem('universe');
      setStrategyLimitNotice(null);
      return id;
    },
    [
      backtestParams.maxHoldings,
      backtestParams.rebalanceCycle,
      buyPriorityOptions,
      dataBlocks.length,
      filterTemplateOptionsBySection,
    ],
  );

  const createDataBlock = () => {
    const hasCreatingStrategy = dataBlocks.some((b) => !b.hasCompletedOnce);
    if (hasCreatingStrategy) {
      setStrategyLimitNotice('현재 생성 중인 전략을 먼저 완료해 주세요.');
      return null;
    }

    if (selectedDataId) {
      const activeBlock = dataBlocks.find((b) => b.id === selectedDataId);
      if (activeBlock && !activeBlock.isCompleted) {
        void completeStrategy(selectedDataId);
      }
    }

    const createdId = appendNewDataBlock(
      `전략은 최대 ${MAX_STRATEGY_COUNT}개까지 생성할 수 있습니다.`,
    );
    if (createdId && isTutorialWaitingCreate) {
      setTutorialDataId(createdId);
      setIsTutorialWaitingCreate(false);
      setIsTutorialOpen(true);
      setActiveItem('universe');
      window.requestAnimationFrame(() => {
        focusSectionInCanvasWithRetry(createdId, 'universe');
      });
    }
    return createdId;
  };

  const cancelStrategyCreation = (dataId: string) => {
    if (isBlockLocked(dataId)) {
      setWorkspaceSyncNotice('자동매매에서 사용 중인 전략은 수정/삭제할 수 없습니다.');
      return;
    }
    const targetBlock = dataBlocks.find((block) => block.id === dataId);
    const removeFromLocalState = () => {
      if (tutorialDataId === dataId) {
        setIsTutorialOpen(false);
        setIsTutorialWaitingCreate(false);
        setTutorialDataId(null);
      }
      setDataBlocks((prev) => {
        const nextDataBlocks = prev.filter((b) => b.id !== dataId);
        if (selectedDataIdRef.current === dataId) {
          if (nextDataBlocks.length > 0) {
            setSelectedDataId(nextDataBlocks[nextDataBlocks.length - 1].id);
            setActiveItem(null);
          } else {
            setSelectedDataId(null);
            setActiveItem(null);
          }
        }
        return nextDataBlocks;
      });
      setStrategies((prev) => {
        const next = { ...prev };
        delete next[dataId];
        return next;
      });
      setBacktestStateByBlock((prev) => {
        const next = { ...prev };
        delete next[dataId];
        return next;
      });
    };

    const strategyId = targetBlock?.strategyId;
    if (strategyId != null) {
      void (async () => {
        try {
          await deleteStrategy(strategyId);
        } catch {
          setWorkspaceSyncNotice('전략 삭제에 실패했습니다. 잠시 후 다시 시도해 주세요.');
          return;
        }
        removeFromLocalState();
      })();
      return;
    }

    removeFromLocalState();
  };

  const closeBacktestHistoryModal = useCallback(() => {
    historyFetchSequenceRef.current += 1;
    setIsHistoryModalOpen(false);
    setHistoryStrategyLabel(null);
    setHistoryRecords([]);
    setHistoryError(null);
    setIsHistoryLoading(false);
    setHistoryActionBacktestId(null);
    setHistoryActionType(null);
  }, []);

  const openBacktestHistoryModal = useCallback(
    (dataId: string) => {
      const targetBlock = dataBlocks.find((block) => block.id === dataId);
      if (!targetBlock || targetBlock.strategyId == null) {
        setWorkspaceSyncNotice('저장된 전략만 백테스트 히스토리를 확인할 수 있습니다.');
        return;
      }
      const strategyId = targetBlock.strategyId;

      const fetchSequence = historyFetchSequenceRef.current + 1;
      historyFetchSequenceRef.current = fetchSequence;
      setIsHistoryModalOpen(true);
      setHistoryStrategyLabel(targetBlock.strategyName);
      setHistoryRecords([]);
      setHistoryError(null);
      setIsHistoryLoading(true);
      setHistoryActionBacktestId(null);
      setHistoryActionType(null);

      void (async () => {
        try {
          const records = await fetchStrategyBacktestHistory(strategyId, 30);
          if (historyFetchSequenceRef.current !== fetchSequence) return;
          setHistoryRecords(records);
        } catch {
          if (historyFetchSequenceRef.current !== fetchSequence) return;
          setHistoryError('백테스트 히스토리를 불러오지 못했습니다.');
        } finally {
          if (historyFetchSequenceRef.current !== fetchSequence) return;
          setIsHistoryLoading(false);
        }
      })();
    },
    [dataBlocks],
  );

  const openBacktestResultFromHistory = useCallback(
    (record: StrategyBacktestHistoryItem) => {
      if (historyActionBacktestId) {
        return;
      }
      setResultBacktestId(record.backtestId);
      setResultStrategyLabel(historyStrategyLabel);
      setResultBacktestDateRange({
        startDate: record.startDate,
        endDate: record.endDate,
      });
      setResultBacktestTiming({
        startedAt: record.startedAt ?? record.requestedAt,
        finishedAt: record.finishedAt,
        elapsedMs: record.elapsedMs,
      });
      setResultBacktestParams(null);
      closeBacktestHistoryModal();
    },
    [closeBacktestHistoryModal, historyActionBacktestId, historyStrategyLabel],
  );

  const cancelBacktestFromHistory = useCallback(
    async (record: StrategyBacktestHistoryItem) => {
      if (historyActionBacktestId) return;

      try {
        setHistoryActionBacktestId(record.backtestId);
        setHistoryActionType('cancel');
        setHistoryError(null);
        await cancelStrategyBacktest(record.backtestId);
        setHistoryRecords((prev) =>
          prev.map((item) =>
            item.backtestId === record.backtestId ? { ...item, status: 'CANCELED' } : item,
          ),
        );
        setLastBatchRunSummary('백테스트 취소 요청을 전송했습니다.');
      } catch (error) {
        const message = axios.isAxiosError(error)
          ? error.response?.data?.error?.message || '백테스트 취소 요청에 실패했습니다.'
          : '백테스트 취소 요청에 실패했습니다.';
        setHistoryError(message);
      } finally {
        setHistoryActionBacktestId(null);
        setHistoryActionType(null);
      }
    },
    [historyActionBacktestId],
  );

  const deleteBacktestFromHistory = useCallback(
    async (record: StrategyBacktestHistoryItem) => {
      if (historyActionBacktestId) return;
      if (!confirm('이 백테스트 기록을 삭제하시겠습니까?')) return;

      try {
        setHistoryActionBacktestId(record.backtestId);
        setHistoryActionType('delete');
        setHistoryError(null);
        await deleteStrategyBacktest(record.backtestId);
        setHistoryRecords((prev) =>
          prev.filter((item) => item.backtestId !== record.backtestId),
        );
      } catch (error) {
        const message = axios.isAxiosError(error)
          ? error.response?.data?.error?.message || '백테스트 기록 삭제에 실패했습니다.'
          : '백테스트 기록 삭제에 실패했습니다.';
        setHistoryError(message);
      } finally {
        setHistoryActionBacktestId(null);
        setHistoryActionType(null);
      }
    },
    [historyActionBacktestId],
  );

  const applyTemplateLine = (dataId: string, section: Section, option: FilterTemplateOption) => {
    if (isBlockLocked(dataId)) return;
    const base = cloneStrategyMap(strategies[dataId] ?? emptyStrategy());
    const currentRules = normalizeSectionRules(
      section,
      base[section],
      filterTemplateOptionsBySection[section] ?? [],
    );
    if (currentRules.some((rule) => rule.templateCode === option.id)) return;

    const policy = sectionPolicies[section];
    const conflictingRule = option.exclusiveGroup
      ? currentRules.find((rule) => {
          const matchedOption = matchTemplateOption(
            rule,
            filterTemplateOptionsBySection[section] ?? [],
          );
          return matchedOption?.exclusiveGroup === option.exclusiveGroup;
        })
      : undefined;

    let nextSectionRules = currentRules;
    if (conflictingRule?.templateCode) {
      nextSectionRules = nextSectionRules.filter(
        (rule) => rule.templateCode !== conflictingRule.templateCode,
      );
    }

    const maxSelectable = policy?.maxSelectable ?? Number.MAX_SAFE_INTEGER;
    if (nextSectionRules.length >= maxSelectable) {
      return;
    }

    nextSectionRules = [...nextSectionRules, createRuleFromTemplate(section, option)];
    const next: StrategyMap = sanitizeBacktestOwnedLines({ ...base, [section]: nextSectionRules });
    setStrategies((prev) => ({ ...prev, [dataId]: next }));
  };

  const replaceTemplateLine = (
    dataId: string,
    section: Section,
    templateCode: string,
    nextExpression: string,
  ) => {
    if (isBlockLocked(dataId)) return;
    const trimmed = nextExpression.trim();
    if (!trimmed) return;
    const base = cloneStrategyMap(strategies[dataId] ?? emptyStrategy());
    const currentRules = normalizeSectionRules(
      section,
      base[section],
      filterTemplateOptionsBySection[section] ?? [],
    );
    const targetIndex = currentRules.findIndex((rule) => rule.templateCode === templateCode);
    if (targetIndex < 0) return;
    const templateOption = (filterTemplateOptionsBySection[section] ?? []).find(
      (option) => option.id === templateCode,
    );

    currentRules[targetIndex] = {
      ...currentRules[targetIndex],
      expression: trimmed,
      params: cloneRuleParamsFromExpression(trimmed, templateOption),
    };

    const next: StrategyMap = sanitizeBacktestOwnedLines({ ...base, [section]: currentRules });
    setStrategies((prev) => ({ ...prev, [dataId]: next }));
  };

  const removeTemplateLine = useCallback(
    (dataId: string, section: Section, templateCode: string) => {
      if (isBlockLocked(dataId)) return;
      setStrategies((prev) => {
        const base = cloneStrategyMap(prev[dataId] ?? emptyStrategy());
        const matchedOption = (filterTemplateOptionsBySection[section] ?? []).find(
          (option) => option.id === templateCode,
        );
        if (matchedOption?.locked) {
          return prev;
        }
        const nextSectionRules = base[section].filter((rule) => rule.templateCode !== templateCode);
        const next: StrategyMap = sanitizeBacktestOwnedLines({
          ...base,
          [section]: nextSectionRules,
        });
        return { ...prev, [dataId]: next };
      });
      setDataBlocks((prev) =>
        prev.map((item) =>
          item.id === dataId
            ? {
                ...item,
                mode: 'custom',
                isCompleted: false,
                editingSection: section,
              }
            : item,
        ),
      );
      setSelectedDataId(dataId);
      setActiveItem(section);
      window.requestAnimationFrame(() => {
        focusSectionInCanvasWithRetry(dataId, section);
      });
    },
    [filterTemplateOptionsBySection, focusSectionInCanvasWithRetry, isBlockLocked],
  );

  const completeStrategy = useCallback(
    async (dataId: string) => {
      if (isBlockLocked(dataId)) {
        setWorkspaceSyncNotice('자동매매에서 사용 중인 전략은 수정할 수 없습니다.');
        return;
      }
      const targetStrategy = applyCatalogDefaultsToStrategyMap(
        cloneStrategyMap(strategies[dataId] ?? emptyStrategy()),
        filterTemplateOptionsBySection,
      );
      const isComplete = sections.every((section) =>
        isSectionSatisfied(targetStrategy[section], sectionPolicies[section]),
      );
      if (!isComplete) return;
      const completedDataBlocks: DataBlock[] = dataBlocks.map(
        (item): DataBlock =>
          item.id === dataId
            ? {
                ...item,
                mode: 'preset',
                isCompleted: true,
                hasCompletedOnce: true,
                editingSection: null,
              }
            : item,
      );
      setDataBlocks(completedDataBlocks);
      await persistWorkspace(completedDataBlocks);
    },
    [
      dataBlocks,
      filterTemplateOptionsBySection,
      isBlockLocked,
      persistWorkspace,
      sectionPolicies,
      strategies,
    ],
  );

  const updateStrategyName = (id: string, strategyName: string) => {
    if (isBlockLocked(id)) return;
    setDataBlocks((prev) =>
      prev.map((block) =>
        block.id === id
          ? { ...block, strategyName, mode: 'custom', isCompleted: false, editingSection: null }
          : block,
      ),
    );
  };

  const updateDataSummary = (id: string, summary: string) => {
    if (isBlockLocked(id)) return;
    setDataBlocks((prev) =>
      prev.map((block) =>
        block.id === id
          ? { ...block, summary, mode: 'custom', isCompleted: false, editingSection: null }
          : block,
      ),
    );
  };

  const updateDataScope = useCallback(
    (id: string, scope: DataScope) => {
      if (isBlockLocked(id)) return;
      setDataBlocks((prev) =>
        prev.map((block) =>
          block.id === id
            ? {
                ...block,
                targetMode: 'universe',
                universeMarkets: [...scope.universeMarkets],
                targets: [],
                sectorScope: cloneSectorScope(scope.sectorScope),
                name: summarizeDataScope(scope),
                mode: 'custom',
                isCompleted: false,
                editingSection: null,
              }
            : block,
        ),
      );
    },
    [isBlockLocked],
  );

  const updateDataBuyPriority = useCallback(
    (id: string, buyPriority: DataBlock['buyPriority']) => {
      if (isBlockLocked(id)) return;
      setDataBlocks((prev) =>
        prev.map((block) =>
          block.id === id
            ? {
                ...block,
                buyPriority: normalizeBuyPriorityConfig(buyPriority, buyPriorityOptions),
                mode: 'custom',
                isCompleted: false,
                editingSection: null,
              }
            : block,
        ),
      );
    },
    [buyPriorityOptions, isBlockLocked],
  );

  const reopenEditMode = useCallback(
    (dataId: string, section?: Section) => {
      if (isBlockLocked(dataId)) return;
      setDataBlocks((prev) =>
        prev.map((item) =>
          item.id === dataId
            ? { ...item, mode: 'custom', isCompleted: false, editingSection: section ?? null }
            : item,
        ),
      );
      setSelectedDataId(dataId);
      setActiveItem(section ?? null);
      if (!section) return;
      window.requestAnimationFrame(() => {
        focusSectionInCanvasWithRetry(dataId, section);
      });
    },
    [focusSectionInCanvasWithRetry, isBlockLocked],
  );

  const enterEditMode = useCallback(
    (dataId: string) => {
      if (isBlockLocked(dataId)) {
        setWorkspaceSyncNotice('자동매매에서 사용 중인 전략은 수정할 수 없습니다.');
        return;
      }
      setDataBlocks((prev) =>
        prev.map((item) =>
          item.id === dataId
            ? { ...item, mode: 'custom', isCompleted: false, editingSection: null }
            : item,
        ),
      );
      setSelectedDataId(dataId);
      setActiveItem(null);
    },
    [isBlockLocked],
  );

  const applySavedStrategyToBlock = (dataId: string, savedId: string) => {
    if (isBlockLocked(dataId)) return;
    const picked = savedStrategies.find((item) => item.id === savedId);
    if (!picked) return;
    setDataBlocks((prev) =>
      prev.map((item) =>
        item.id === dataId
          ? {
              ...item,
              strategyName: picked.name,
              summary: picked.description,
              targetMode: picked.targetMode,
              universeMarkets: [...picked.universeMarkets],
              targets: cloneTargets(picked.targets),
              sectorScope: cloneSectorScope(picked.sectorScope),
              savedStrategyId: picked.id,
              mode: 'custom',
              isCompleted: false,
              hasCompletedOnce: false,
              editingSection: null,
              buyPriority: normalizeBuyPriorityConfig(picked.buyPriority, buyPriorityOptions),
            }
          : item,
      ),
    );
    const normalized = toSingleLineStrategyMap(cloneStrategyMap(picked.strategy));
    setStrategies((prev) => ({
      ...prev,
      [dataId]: sanitizeBacktestOwnedLines(normalized),
    }));
    setSelectedDataId(dataId);
  };

  const backtestTargets = useMemo(
    () =>
      dataBlocks
        .filter(
          (block) =>
            block.strategyId != null &&
            sections.some(
              (section) => (effectiveStrategies[block.id] ?? emptyStrategy())[section].length > 0,
            ) &&
            hasConfiguredTargets(block),
        )
        .map((block) => ({
          clientId: block.id,
          strategyId: block.strategyId as number,
          label: block.strategyName || '전략',
          detail: `${serializeDataScope(block)} · ${(backtestStateByBlock[block.id] ?? 'none') === 'done' ? '완료' : '미실행'}`,
        })),
    [dataBlocks, effectiveStrategies, backtestStateByBlock],
  );

  const runBatchBacktest = async (params: BacktestRunParams) => {
    if (isBatchBacktestSubmitting) return;
    if (progressBacktestId) {
      setLastBatchRunSummary(CONCURRENT_BACKTEST_NOTICE);
      setIsBatchBacktestOpen(false);
      return;
    }
    const target = backtestTargets.find((item) => item.strategyId === params.strategyId);
    if (!target) return;

    try {
      setIsBatchBacktestSubmitting(true);
      const result = await requestStrategyBacktest(params);
      const normalizedStatus = (result.status ?? '').toUpperCase();
      const isCompleted = COMPLETED_BACKTEST_STATUSES.has(normalizedStatus);

      setBacktestStateByBlock((prev) => ({
        ...prev,
        [target.clientId]: isCompleted ? 'done' : (prev[target.clientId] ?? 'none'),
      }));
      setBacktestParams((prev) => ({
        ...prev,
        startDate: params.startDate,
        endDate: prev.endDate,
        backtestRangeMode: params.backtestRangeMode,
        fee: String(params.feeRate),
        slippage: String(params.slippageRate),
        capital: String(params.capital),
        rebalanceCycle: params.rebalanceCycle,
        maxHoldings: String(params.maxHoldings),
      }));
      setLastBatchRunSummary(
        isCompleted
          ? `요청 완료: ${target.label} · 전략ID ${result.strategyId} · 상태 ${result.status} · 요청ID ${result.requestId} · 소요 ${result.elapsedMs ?? '-'}ms`
          : `요청 접수: ${target.label} · 전략ID ${result.strategyId} · 상태 ${result.status} · 요청ID ${result.requestId} (백그라운드 실행 중)`,
      );
      const nextTiming = {
        startedAt: result.startedAt,
        finishedAt: result.finishedAt,
        elapsedMs: result.elapsedMs,
      };
      if (isCompleted) {
        setResultBacktestId(result.requestId);
        setResultStrategyLabel(target.label);
        setResultBacktestTiming(nextTiming);
        setResultBacktestDateRange(null);
        setResultBacktestParams(params);
        setProgressBacktestId(null);
        setProgressStrategyLabel(null);
        setProgressBacktestTiming(null);
        setProgressBacktestParams(null);
      } else {
        setProgressBacktestId(result.requestId);
        setProgressStrategyLabel(target.label);
        setProgressBacktestTiming(nextTiming);
        setProgressBacktestParams(params);
      }
      setIsBatchBacktestOpen(false);
    } catch (error) {
      const message = resolveBacktestRunErrorMessage(error);
      setLastBatchRunSummary(message);
    } finally {
      setIsBatchBacktestSubmitting(false);
    }
  };

  const cancelProgressBacktest = useCallback(async () => {
    if (!progressBacktestId || isBacktestCanceling) {
      return;
    }

    try {
      setIsBacktestCanceling(true);
      await cancelStrategyBacktest(progressBacktestId);
      setLastBatchRunSummary('백테스트 중단 요청을 전송했습니다. 잠시 후 취소 상태가 반영됩니다.');
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? error.response?.data?.error?.message || '백테스트 중단 요청에 실패했습니다.'
        : '백테스트 중단 요청에 실패했습니다.';
      setLastBatchRunSummary(message);
    } finally {
      setIsBacktestCanceling(false);
    }
  }, [progressBacktestId, isBacktestCanceling]);

  const openBatchBacktestWithAutoSave = useCallback(async () => {
    if (isWorkspaceLoading || isWorkspacePersisting || isBatchBacktestSubmitting) {
      return;
    }

    const isEditingMode = dataBlocks.some(
      (block) => block.mode === 'custom' && block.hasCompletedOnce,
    );
    if (isEditingMode) {
      const hasSaved = await persistWorkspace(dataBlocks, {
        failureNotice: '편집 중인 전략 저장에 실패해 백테스트를 열 수 없습니다.',
      });
      if (!hasSaved) {
        return;
      }

      setDataBlocks((prev) =>
        prev.map(
          (block): DataBlock =>
            block.mode === 'custom' && block.hasCompletedOnce
              ? {
                  ...block,
                  mode: 'preset',
                  isCompleted: true,
                  editingSection: null,
                }
              : block,
        ),
      );
      setActiveItem(null);
    }

    setIsBatchBacktestOpen(true);
  }, [
    dataBlocks,
    isBatchBacktestSubmitting,
    isWorkspaceLoading,
    isWorkspacePersisting,
    persistWorkspace,
  ]);

  const handleApplyAiStrategy = useCallback(
    (recommended: RecommendedStrategy, targetAction: 'overwrite' | 'new', targetId?: string) => {
      let finalTargetId = selectedDataId;

      if (targetAction === 'new') {
        const hasCreatingStrategy = dataBlocks.some((b) => !b.hasCompletedOnce);
        if (hasCreatingStrategy) {
          setStrategyLimitNotice('현재 생성 중인 전략을 먼저 완료해 주세요.');
          return;
        }
        if (dataBlocks.length >= MAX_STRATEGY_COUNT) {
          setStrategyLimitNotice(`전략은 최대 ${MAX_STRATEGY_COUNT}개까지 생성할 수 있습니다.`);
          return;
        }
        finalTargetId = `strategy-${makeId()}`;

        const scope: DataScope = {
          universeMarkets:
            recommended.scope?.universeMarkets?.length > 0
              ? recommended.scope.universeMarkets
              : [...DEFAULT_UNIVERSE_MARKETS],
          sectorScope: { majors: [], sectors: [] },
        };

        setDataBlocks((prev) => [
          ...prev,
          {
            id: finalTargetId!,
            name: summarizeDataScope(scope),
            summary: recommended.description || `Universe: ${scope.universeMarkets.join(', ')}`,
            strategyName: recommended.name || `새 AI 전략`,
            targetMode: 'universe',
            universeMarkets: scope.universeMarkets,
            targets: [],
            sectorScope: cloneSectorScope(scope.sectorScope),
            mode: 'custom',
            isCompleted: false,
            hasCompletedOnce: false,
            editingSection: null,
            buyPriority: recommended.buyPriority
              ? normalizeBuyPriorityConfig(
                  {
                    ...recommended.buyPriority,
                    secondaryCode: recommended.buyPriority.secondaryCode ?? null,
                  },
                  buyPriorityOptions,
                )
              : buyPriorityOptions.length > 0
                ? getDefaultBuyPriorityConfig(buyPriorityOptions)
                : createEmptyBuyPriorityConfig(),
          },
        ]);

        setSelectedDataId(finalTargetId!);
      } else if (targetAction === 'overwrite' && targetId) {
        finalTargetId = targetId;
        if (isBlockLocked(finalTargetId)) {
          setWorkspaceSyncNotice('자동매매에서 사용 중인 전략은 수정할 수 없습니다.');
          return;
        }
        setSelectedDataId(finalTargetId!);
      }

      if (!finalTargetId) return;

      if (targetAction === 'overwrite') {
        setDataBlocks((prev) =>
          prev.map((block) =>
            block.id === finalTargetId
              ? {
                  ...block,
                  universeMarkets:
                    (recommended.scope?.universeMarkets?.length ?? 0) > 0
                      ? recommended.scope?.universeMarkets || []
                      : block.universeMarkets,
                  sectorScope: block.sectorScope,
                  buyPriority: recommended.buyPriority
                    ? normalizeBuyPriorityConfig(
                        {
                          ...recommended.buyPriority,
                          secondaryCode: recommended.buyPriority.secondaryCode ?? null,
                        },
                        buyPriorityOptions,
                      )
                    : block.buyPriority,
                  mode: 'custom',
                  isCompleted: false,
                  name: summarizeDataScope({
                    universeMarkets:
                      (recommended.scope?.universeMarkets?.length ?? 0) > 0
                        ? recommended.scope?.universeMarkets || []
                        : block.universeMarkets,
                    sectorScope: block.sectorScope,
                  }),
                }
              : block,
          ),
        );
      }

      setStrategies((prev) => {
        const currentStrategy =
          targetAction === 'new'
            ? emptyStrategy()
            : cloneStrategyMap(prev[finalTargetId!] ?? emptyStrategy());
        const nextStrategy: StrategyMap = { ...currentStrategy };
        const aiRulesBySection = recommended.rulesBySection ?? {};

        sections.forEach((targetSection) => {
          const options = filterTemplateOptionsBySection[targetSection] ?? [];
          const aiSectionRules = aiRulesBySection[targetSection] ?? [];

          const parsedAiRules: StrategyRuleValue[] = aiSectionRules.map(
              (aiRule: ChatbotRule, index: number) => {
                const matchedOption = options.find((o) => o.id === aiRule.id);

                let expression = matchedOption?.line || '';
                if (matchedOption && aiRule.parameters && aiRule.parameters.length > 0) {
                  expression = injectTemplateParameters(
                    matchedOption.line,
                    matchedOption,
                    aiRule.parameters,
                  );
                }

                return {
                  id: `${targetSection}-${matchedOption?.id ?? makeId()}`,
                  section: targetSection,
                  order: index + 1,
                  templateCode: matchedOption?.id ?? null,
                  expression,
                  params: matchedOption
                    ? cloneRuleParamsFromExpression(expression, matchedOption)
                    : [],
                  enabled: aiRule.enabled,
                };
              },
            );

          nextStrategy[targetSection] = enrichAiSectionRules(
            targetSection,
            parsedAiRules,
            options,
            sectionPolicies[targetSection],
          );
        });

        return {
          ...prev,
          [finalTargetId!]: sanitizeBacktestOwnedLines(nextStrategy),
        };
      });

      setWorkspaceSyncNotice('AI 추천 전략이 적용되었습니다.');
      setTimeout(() => setWorkspaceSyncNotice(null), 3000);
    },
    [
      selectedDataId,
      filterTemplateOptionsBySection,
      sectionPolicies,
      dataBlocks,
      buyPriorityOptions,
      isBlockLocked,
    ],
  );

  const currentStrategyContext = useMemo(() => {
    if (!selectedDataId) return undefined;
    const block = dataBlocks.find((b) => b.id === selectedDataId);
    if (!block) return undefined;

    const rules = effectiveStrategies[selectedDataId] || emptyStrategy();

    const contextObj = {
      name: block.strategyName || block.name,
      scope: {
        universeMarkets: block.universeMarkets,
        sectorScope: block.sectorScope,
      },
      buyPriority: block.buyPriority,
      rulesBySection: {
        universe: rules.universe
          .filter((r) => r.enabled)
          .map((r) => ({
            section: 'universe',
            id: r.templateCode || r.id,
            parameters: (r.params || []).map((p) => String(p.value)),
            enabled: r.enabled,
          })),
        entry: rules.entry
          .filter((r) => r.enabled)
          .map((r) => ({
            section: 'entry',
            id: r.templateCode || r.id,
            parameters: (r.params || []).map((p) => String(p.value)),
            enabled: r.enabled,
          })),
        regime: rules.regime
          .filter((r) => r.enabled)
          .map((r) => ({
            section: 'regime',
            id: r.templateCode || r.id,
            parameters: (r.params || []).map((p) => String(p.value)),
            enabled: r.enabled,
          })),
        sizing: rules.sizing
          .filter((r) => r.enabled)
          .map((r) => ({
            section: 'sizing',
            id: r.templateCode || r.id,
            parameters: (r.params || []).map((p) => String(p.value)),
            enabled: r.enabled,
          })),
        exit: rules.exit
          .filter((r) => r.enabled)
          .map((r) => ({
            section: 'exit',
            id: r.templateCode || r.id,
            parameters: (r.params || []).map((p) => String(p.value)),
            enabled: r.enabled,
          })),
      },
    };

    return JSON.stringify(contextObj, null, 2);
  }, [selectedDataId, dataBlocks, effectiveStrategies]);

  const tutorialStrategyData = useMemo(() => {
    if (!tutorialDataId) {
      return null;
    }
    const targetBlock = dataBlocks.find((block) => block.id === tutorialDataId);
    if (!targetBlock) {
      return null;
    }
    if (isBlockLocked(targetBlock.id)) {
      return null;
    }
    return targetBlock;
  }, [dataBlocks, isBlockLocked, tutorialDataId]);

  const tutorialSelectedSectionCounts = useMemo<Record<Section, number>>(() => {
    if (!tutorialStrategyData) {
      return ZERO_SECTION_COUNTS;
    }
    const targetStrategy = effectiveStrategies[tutorialStrategyData.id] ?? emptyStrategy();
    return {
      universe: targetStrategy.universe.length,
      entry: targetStrategy.entry.length,
      regime: targetStrategy.regime.length,
      sizing: targetStrategy.sizing.length,
      exit: targetStrategy.exit.length,
    };
  }, [effectiveStrategies, tutorialStrategyData]);

  const moveTutorialToSection = useCallback(
    (section: Section) => {
      if (!tutorialDataId) {
        setWorkspaceSyncNotice('튜토리얼 대상 전략을 찾지 못했습니다. 튜토리얼을 다시 시작해 주세요.');
        return;
      }
      const tutorialBlock = dataBlocks.find((block) => block.id === tutorialDataId);
      if (!tutorialBlock || isBlockLocked(tutorialDataId)) {
        setWorkspaceSyncNotice('튜토리얼 대상 전략을 찾지 못했습니다. 튜토리얼을 다시 시작해 주세요.');
        return;
      }
      if (tutorialBlock.mode !== 'custom') {
        enterEditMode(tutorialDataId);
      }
      setSelectedDataId(tutorialDataId);
      setActiveItem(section);
      window.requestAnimationFrame(() => {
        focusSectionInCanvasWithRetry(tutorialDataId, section, 'end');
      });
    },
    [dataBlocks, enterEditMode, focusSectionInCanvasWithRetry, isBlockLocked, tutorialDataId],
  );

  const openGuidedTutorial = useCallback(() => {
    if (!canCreateDataBlock) {
      setStrategyLimitNotice(TUTORIAL_CREATE_LIMIT_NOTICE);
      return;
    }
    setTutorialDataId(null);
    setIsTutorialWaitingCreate(true);
    setIsTutorialOpen(true);
    setStrategyLimitNotice(null);
  }, [canCreateDataBlock]);

  const closeTutorial = useCallback(() => {
    setIsTutorialOpen(false);
    setIsTutorialWaitingCreate(false);
    setTutorialDataId(null);
  }, []);

  const completeFirstStartAndSyncStore = useCallback(async () => {
    await completeFirstStart();
    if (user) {
      setUser({ ...user, firstStart: false });
      return;
    }
    const profile = await getMyProfile();
    setUser(profile);
  }, [setUser, user]);

  const handleTutorialDecision = useCallback(
    async (openTutorial: boolean) => {
      if (isTutorialDecisionSubmitting) {
        return;
      }
      setIsTutorialDecisionSubmitting(true);
      try {
        await completeFirstStartAndSyncStore();
        setIsTutorialPromptOpen(false);
        if (openTutorial) {
          openGuidedTutorial();
        } else {
          setIsTutorialOpen(false);
        }
      } catch {
        setWorkspaceSyncNotice('튜토리얼 상태를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      } finally {
        setIsTutorialDecisionSubmitting(false);
      }
    },
    [completeFirstStartAndSyncStore, isTutorialDecisionSubmitting, openGuidedTutorial],
  );

  const openTutorialFromHeader = useCallback(() => {
    openGuidedTutorial();
  }, [openGuidedTutorial]);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col bg-[#f8f6f0]">
      <StrategyBuilderTopBar
        batchTargetCount={backtestTargets.length}
        strategyCount={dataBlocks.length}
        maxStrategyCount={MAX_STRATEGY_COUNT}
        canCreateDataBlock={canCreateDataBlock}
        canOpenTutorial={canCreateDataBlock}
        tutorialDisabledReason={TUTORIAL_CREATE_LIMIT_NOTICE}
        onOpenTutorial={openTutorialFromHeader}
        onOpenBatchBacktest={() => {
          void openBatchBacktestWithAutoSave();
        }}
        onCreateDataBlock={createDataBlock}
        strategyLimitNotice={strategyLimitNotice}
        lastBatchRunSummary={lastBatchRunSummary}
      />
      {workspaceSyncNotice && (
        <div className="border-b border-blue-200 bg-blue-50 px-5 py-2 text-xs font-medium text-blue-700">
          {workspaceSyncNotice}
        </div>
      )}
      {isWorkspaceLoading && (
        <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-2 text-xs font-medium text-zinc-600">
          전략 워크스페이스를 불러오는 중...
        </div>
      )}

      <StrategyBuilderWorkspace
        boardProps={{
          visibleBlocks,
          strategies: effectiveStrategies,
          selectedDataId,
          isSidebarOpen,
          activeSection,
          canvasZoom,
          setSelectedDataId,
          setActiveSection: (section, options) => {
            setActiveItem(section);
            if (!section || options?.skipAutoFocus) return;
            window.requestAnimationFrame(() => {
              const currentDataId = selectedDataIdRef.current;
              if (!currentDataId) return;
              focusSectionInCanvasWithRetry(currentDataId, section);
            });
          },
          updateStrategyName,
          updateDataSummary,
          updateDataScope,
          updateDataBuyPriority,
          onEnterEditMode: enterEditMode,
          onCompleteStrategy: completeStrategy,
          onCancelStrategy: cancelStrategyCreation,
          onDeleteStrategy: cancelStrategyCreation,
          onOpenBacktestHistory: openBacktestHistoryModal,
          savedStrategies,
          applySavedStrategy: applySavedStrategyToBlock,
          buyPriorityOptions,
          filterTemplateOptionsBySection,
          sectionPolicies,
          onApplyTemplateLine: applyTemplateLine,
          onReplaceTemplateLine: replaceTemplateLine,
          onRemoveTemplateLine: removeTemplateLine,
          onReopenEditMode: reopenEditMode,
          setViewportRef,
          lockedStrategyInfoByDataId,
        }}
      />
      <StrategyBatchBacktestModal
        isOpen={isBatchBacktestOpen}
        isSubmitting={isBatchBacktestSubmitting}
        targets={backtestTargets}
        initialParams={backtestParams}
        onClose={() => {
          if (isBatchBacktestSubmitting) return;
          setIsBatchBacktestOpen(false);
        }}
        onRun={runBatchBacktest}
      />
      <StrategyBacktestHistoryModal
        isOpen={isHistoryModalOpen}
        strategyLabel={historyStrategyLabel}
        isLoading={isHistoryLoading}
        error={historyError}
        records={historyRecords}
        actionBacktestId={historyActionBacktestId}
        actionType={historyActionType}
        onClose={closeBacktestHistoryModal}
        onSelect={openBacktestResultFromHistory}
        onCancelRecord={(record) => {
          void cancelBacktestFromHistory(record);
        }}
        onDeleteRecord={(record) => {
          void deleteBacktestFromHistory(record);
        }}
      />
      <StrategyBacktestResultModal
        isOpen={Boolean(resultBacktestId)}
        backtestId={resultBacktestId}
        strategyLabel={resultStrategyLabel}
        dateRange={resultBacktestDateRange}
        timing={resultBacktestTiming}
        params={resultBacktestParams}
        onClose={() => {
          setResultBacktestId(null);
          setResultStrategyLabel(null);
          setResultBacktestTiming(null);
          setResultBacktestDateRange(null);
          setResultBacktestParams(null);
          if (typeof window !== 'undefined') {
            window.sessionStorage.removeItem(BACKTEST_RETURN_STATE_KEY);
          }
        }}
      />
      <StrategyBacktestProgressModal
        isOpen={Boolean(progressBacktestId)}
        backtestId={progressBacktestId}
        strategyLabel={progressStrategyLabel}
        isCanceling={isBacktestCanceling}
        onClose={() => {
          setIsBacktestCanceling(false);
          setProgressBacktestId(null);
          setProgressStrategyLabel(null);
          setProgressBacktestTiming(null);
          setProgressBacktestParams(null);
        }}
        onCancel={() => {
          void cancelProgressBacktest();
        }}
        onCompleted={() => {
          setIsBacktestCanceling(false);
          setProgressBacktestId((prev) => {
            if (prev) {
              setResultBacktestId(prev);
            }
            return null;
          });
          setProgressStrategyLabel((prev) => {
            setResultStrategyLabel(prev);
            return null;
          });
          setProgressBacktestTiming((prev) => {
            setResultBacktestTiming(prev);
            return null;
          });
          setResultBacktestDateRange(null);
          setProgressBacktestParams((prev) => {
            setResultBacktestParams(prev);
            return null;
          });
        }}
        onFailed={(message) => {
          setIsBacktestCanceling(false);
          setLastBatchRunSummary(message);
          setProgressBacktestId(null);
          setProgressStrategyLabel(null);
          setProgressBacktestTiming(null);
          setProgressBacktestParams(null);
        }}
      />
      <StrategyTutorialPromptModal
        isOpen={isTutorialPromptOpen}
        isSubmitting={isTutorialDecisionSubmitting}
        onYes={() => {
          void handleTutorialDecision(true);
        }}
        onNo={() => {
          void handleTutorialDecision(false);
        }}
      />
      <StrategyOnboardingTutorialModal
        isOpen={isTutorialOpen}
        activeSection={activeSection}
        isStrategyPrepared={Boolean(tutorialStrategyData)}
        selectedSectionCounts={tutorialSelectedSectionCounts}
        filterOptionsBySection={filterTemplateOptionsBySection}
        sectionPolicies={sectionPolicies}
        onMoveToSection={moveTutorialToSection}
        onClose={closeTutorial}
      />
      <ChatbotContainer
        strategyId={selectedDataId ?? undefined}
        strategyContext={currentStrategyContext}
        onApplyStrategy={handleApplyAiStrategy}
        templateOptions={filterTemplateOptionsBySection}
      />
    </div>
  );
}

export default function StrategyBuilderPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center bg-[#f8f6f0] text-sm text-zinc-500">
          전략 페이지를 불러오는 중...
        </div>
      }
    >
      <StrategyBuilderPageContent />
    </React.Suspense>
  );
}
