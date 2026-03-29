import React, { useEffect, useRef, useState } from 'react';
import ConfirmModal from '@/components/common/ConfirmModal';
import {
  ChevronDown,
  ChevronRight,
  Info,
  Trash2,
  Globe,
  Target,
  Shield,
  Flag,
  TrendingUp,
  History,
  X,
  LayoutDashboard,
  Activity,
} from 'lucide-react';
import {
  emptyStrategy,
  getNodeKey,
  sectionCardTone,
  sectionMeta,
  sections,
  formatBuyPrioritySummary,
  formatKoreanLine,
} from '@/domains/strategy/constants';
import {
  BuyPriorityTemplateOption,
  DataBlock,
  FilterSectionPolicyJson,
  FilterTemplateOption,
  SavedStrategy,
  Section,
  StrategyMap,
  StrategyRuleValue,
} from '@/domains/strategy/types';
import { StrategyNodeCard } from '@/domains/strategy/components/StrategyNodeCard';
import { StrategyCompactSectionCard } from '@/domains/strategy/components/StrategyCompactSectionCard';
import { StrategyBuyPriorityModal } from '@/domains/strategy/components/StrategyBuyPriorityModal';
import { StrategyScopeEditor } from '@/domains/strategy/components/StrategyScopeEditor';
import Tooltip from '@/components/ui/Tooltip';

const NUMBER_REGEX = /-?\d+(?:\.\d+)?/g;
const TRADING_MODE_LABELS: Record<string, string> = {
  PAPER: '모의투자',
  LIVE: '실전투자',
};

type TemplateDraft = {
  templateId: string;
  optionLine: string;
  numbers: string[];
  activeNumberIndex: number | null;
};

type OptionDisplayGroupKind = 'required' | 'exclusive' | 'optional';

type OptionDisplayGroup = {
  id: string;
  label: string;
  description: string;
  kind: OptionDisplayGroupKind;
  options: FilterTemplateOption[];
};

type LinePart = { kind: 'text'; value: string } | { kind: 'number'; value: string };
type ReadableLinePart = { kind: 'text'; value: string } | { kind: 'number'; value: string };

const extractNumbers = (line: string): string[] => {
  NUMBER_REGEX.lastIndex = 0;
  const matches = line.match(NUMBER_REGEX);
  return matches ? [...matches] : [];
};

const fallbackTemplateNumbers = (option: FilterTemplateOption): string[] => {
  const parameterCount = Math.max(0, option.parameterCount ?? 0);
  return Array.from({ length: parameterCount }, (_, index) => option.presets?.[index]?.[0] ?? '0');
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

type TemplateParseResult = {
  numbers: string[];
  error: string | null;
};

const parseTemplateNumbersStrict = (
  expression: string,
  option: FilterTemplateOption,
): TemplateParseResult => {
  const parameterCount = Math.max(0, option.parameterCount ?? 0);
  if (parameterCount === 0) {
    return { numbers: [], error: null };
  }

  const templateNumbers = extractNumbers(option.line);
  const expressionNumbers = extractNumbers(expression);
  const templateParamIndices = resolveTemplateParamIndices(option.line, option);

  if (
    templateParamIndices.length !== parameterCount ||
    templateParamIndices.some((value) => value < 0)
  ) {
    return {
      numbers: fallbackTemplateNumbers(option),
      error: '템플릿 파라미터 매핑을 해석할 수 없습니다.',
    };
  }

  if (templateNumbers.length !== expressionNumbers.length) {
    return {
      numbers: fallbackTemplateNumbers(option),
      error: '숫자 형식이 템플릿과 다릅니다.',
    };
  }

  const paramSlotByTokenIndex = new Map<number, number>();
  templateParamIndices.forEach((tokenIndex, slotIndex) => {
    paramSlotByTokenIndex.set(tokenIndex, slotIndex);
  });

  for (let tokenIndex = 0; tokenIndex < templateNumbers.length; tokenIndex += 1) {
    const slotIndex = paramSlotByTokenIndex.get(tokenIndex);
    if (slotIndex == null) {
      if (!equalsNumericToken(expressionNumbers[tokenIndex], templateNumbers[tokenIndex])) {
        return {
          numbers: fallbackTemplateNumbers(option),
          error: '고정 값이 템플릿과 다릅니다.',
        };
      }
      continue;
    }
    const allowedPresets = option.presets?.[slotIndex] ?? [];
    if (allowedPresets.length === 0) continue;
    const isPresetValue = allowedPresets.some((preset) =>
      equalsNumericToken(expressionNumbers[tokenIndex], preset),
    );
    if (!isPresetValue) {
      return {
        numbers: fallbackTemplateNumbers(option),
        error: '파라미터 값이 허용 범위를 벗어났습니다.',
      };
    }
  }

  return {
    numbers: templateParamIndices.map((tokenIndex) => expressionNumbers[tokenIndex]),
    error: null,
  };
};

const replaceTemplateNumbers = (
  line: string,
  option: FilterTemplateOption,
  numbers: string[],
): string => {
  NUMBER_REGEX.lastIndex = 0;
  const matches = Array.from(line.matchAll(NUMBER_REGEX));
  if (matches.length === 0 || numbers.length === 0) {
    return line;
  }
  const indices = resolveTemplateParamIndices(line, option);
  const replacementByMatchIndex = new Map<number, string>();
  indices.forEach((matchIndex, slotIndex) => {
    if (matchIndex < 0) return;
    replacementByMatchIndex.set(matchIndex, numbers[slotIndex] ?? '');
  });
  let result = '';
  let cursor = 0;

  matches.forEach((match, matchIndex) => {
    const matchedText = match[0];
    const start = match.index ?? -1;
    if (start < 0) return;
    const end = start + matchedText.length;

    result += line.slice(cursor, start);
    result += replacementByMatchIndex.get(matchIndex) ?? matchedText;
    cursor = end;
  });

  result += line.slice(cursor);
  return result;
};

const splitLineByNumbers = (line: string): LinePart[] => {
  const parts: LinePart[] = [];
  NUMBER_REGEX.lastIndex = 0;
  let cursor = 0;
  let match = NUMBER_REGEX.exec(line);

  while (match) {
    const numberText = match[0];
    const start = match.index;
    const end = start + numberText.length;
    if (start > cursor) parts.push({ kind: 'text', value: line.slice(cursor, start) });
    parts.push({ kind: 'number', value: numberText });
    cursor = end;
    match = NUMBER_REGEX.exec(line);
  }

  if (cursor < line.length) parts.push({ kind: 'text', value: line.slice(cursor) });
  if (parts.length === 0) parts.push({ kind: 'text', value: line });

  return parts;
};

const toReadableLineParts = (
  option: FilterTemplateOption,
  expression: string,
): ReadableLinePart[] => {
  const parsed = parseTemplateNumbersStrict(expression, option);
  if (parsed.error) {
    return splitLineByNumbers(expression.replace(/\s*=\s*1\s*$/, ''));
  }
  const numbers = parsed.numbers;
  const stabilizeDecimal = (value: number, digits = 6): number => {
    if (!Number.isFinite(value)) return value;
    return Number(value.toFixed(digits));
  };
  const formatPercent = (value: string): string => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return value;
    const percentValue = Math.abs(numeric) <= 1 ? numeric * 100 : numeric;
    const stablePercentValue = stabilizeDecimal(percentValue);
    return `${formatDisplayNumber(String(stablePercentValue))}%`;
  };
  const formatPercentGap = (value: string): string => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return value;
    const percentGap = numeric > 1 ? (numeric - 1) * 100 : numeric * 100;
    const stablePercentGap = stabilizeDecimal(percentGap);
    return `${formatDisplayNumber(String(stablePercentGap))}%`;
  };
  const formatDays = (value: string): string => `${formatDisplayNumber(value)}일`;
  const formatWon = (value: string): string => `${formatDisplayNumber(value)}원`;
  const formatEok = (value: string): string => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return value;
    return `${formatDisplayNumber(String(numeric / 100000000))}억`;
  };
  const formatPoints = (value: string): string => `${formatDisplayNumber(value)}점`;
  const formatMultiplier = (value: string): string => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return value;
    return `${formatDisplayNumber(String(numeric))}배`;
  };
  const formatCount = (value: string): string => `${formatDisplayNumber(value)}개`;
  const formatStocks = (value: string): string => `${formatDisplayNumber(value)}종목`;

  const formatOptionParamValue = (optionId: string, index: number, value: string): string => {
    switch (optionId) {
      case 'entry-median-trade-value-min':
      case 'entry-recent-min-trade-value':
        return index === 0 ? formatDays(value) : formatEok(value);
      case 'entry-listed-days-min':
      case 'ranking-price-over-ma':
      case 'ranking-breakout-confirmation':
      case 'exit-max-hold-days':
      case 'exit-breakout-failure':
      case 'exit-no-progress':
        return formatDays(value);
      case 'entry-min-price':
        return formatWon(value);
      case 'ranking-ma-bullish':
      case 'exit-trend-break':
        return formatDays(value);
      case 'ranking-momentum-score-min':
        return formatPoints(value);
      case 'ranking-new-high-proximity':
        return index === 0 ? formatDays(value) : formatPercent(value);
      case 'ranking-relative-trade-value':
        return index === 0 ? formatDays(value) : formatMultiplier(value);
      case 'risk-market-breadth-ma60':
      case 'risk-market-breadth-ma20':
        return formatPercent(value);
      case 'risk-newhigh-newlow-ratio':
        return index === 0 ? formatDays(value) : formatPercentGap(value);
      case 'risk-sector-breadth':
      case 'risk-sector-strength':
        return index === 0 ? formatDays(value) : formatPercent(value);
      case 'execution-risk-per-trade':
      case 'execution-max-weight':
        return formatPercent(value);
      case 'execution-max-daily-buys':
        return formatCount(value);
      case 'execution-position-vs-liquidity':
        return index === 0 ? formatDays(value) : formatPercent(value);
      case 'execution-sector-max-holdings':
        return formatStocks(value);
      case 'exit-atr-stop':
        return index === 0 ? formatMultiplier(value) : formatDays(value);
      default:
        return formatDisplayNumber(value);
    }
  };

  const numberPart = (index: number): ReadableLinePart => ({
    kind: 'number',
    value: formatOptionParamValue(option.id, index, numbers[index] ?? ''),
  });
  const textPart = (value: string): ReadableLinePart => ({ kind: 'text', value });

  switch (option.id) {
    case 'entry-median-trade-value-min':
      return [
        textPart('최근 '),
        numberPart(0),
        textPart('동안의 거래대금을 나열했을 때 중간 금액이 '),
        numberPart(1),
        textPart(' 이상인 종목만'),
      ];
    case 'entry-recent-min-trade-value':
      return [
        textPart('최근 '),
        numberPart(0),
        textPart('간 매일 '),
        numberPart(1),
        textPart(' 이상의 거래가 발생하는 종목만'),
      ];
    case 'entry-listed-days-min':
      return [textPart('상장 한지 '), numberPart(0), textPart('이 넘은 종목만')];
    case 'entry-min-price':
      return [textPart('주식 가격이 '), numberPart(0), textPart('보다 높은 종목만 살게요')];
    case 'ranking-price-over-ma':
      return [
        textPart('오늘 주식 가격(종가)이 최근 '),
        numberPart(0),
        textPart(' 평균 가격보다 높을 때만 사요'),
      ];
    case 'ranking-ma-bullish':
      return [
        textPart('최근 '),
        numberPart(0),
        textPart(' 평균 가격이 '),
        numberPart(1),
        textPart(' 평균 가격보다 더 높을 때만 사요'),
      ];
    case 'ranking-momentum-score-min':
      return [
        textPart('주식이 올라가는 힘(모멘텀 점수)이 '),
        numberPart(0),
        textPart(' 이상으로 강할 때만 사요'),
      ];
    case 'ranking-new-high-proximity':
      return [
        textPart('현재 주가가 최근 '),
        numberPart(0),
        textPart(' 동안의 최고 가격에 '),
        numberPart(1),
        textPart(' 수준까지 바짝 다가섰을 때만 사요'),
      ];
    case 'ranking-breakout-confirmation':
      return [
        textPart('최근 '),
        numberPart(0),
        textPart(' 동안의 최고 가격보다 현재 주가가 더 높을 때 사요'),
      ];
    case 'ranking-relative-trade-value':
      return [
        textPart('최근 '),
        numberPart(0),
        textPart(' 금액이 주식이 거래된 금액보다 '),
        numberPart(1),
        textPart(' 이상 많이 거래되면 사요'),
      ];
    case 'risk-market-breadth-ma60':
      return [
        textPart('60일 평균가격보다 현재가격이 높은 종목 비율이 '),
        numberPart(0),
        textPart(' 이상인 상승장일 때만 사요'),
      ];
    case 'risk-market-breadth-ma20':
      return [
        textPart('20일 평균가격보다 현재가격이 높은 종목 비율이 '),
        numberPart(0),
        textPart(' 이상인 상승장일 때만 사요'),
      ];
    case 'risk-newhigh-newlow-ratio':
      return [
        textPart('최근 '),
        numberPart(0),
        textPart(' 기준으로 새로운 저점을 찍은 종목보다 새로운 고점을 찍는 종목이 '),
        numberPart(1),
        textPart(' 더 많아야 사요'),
      ];
    case 'risk-sector-breadth':
      return [
        textPart('같은 업종 내에서 최근 '),
        numberPart(0),
        textPart(' 평균가격보다 현재가격이 높은 종목 비율이 '),
        numberPart(1),
        textPart(' 이상인 상승장일 때만 사요'),
      ];
    case 'risk-sector-strength':
      return [
        textPart('해당 업종에 속한 종목들이 최근 '),
        numberPart(0),
        textPart('간 평균 수익률이 '),
        numberPart(1),
        textPart('이상 일때 사요'),
      ];
    case 'execution-risk-per-trade':
      return [
        textPart('한 종목에서 내가 투자한 원금의 '),
        numberPart(0),
        textPart(' 이상 손실이 발생하면 팔아요'),
      ];
    case 'execution-max-weight':
      return [textPart('한 종목을 '), numberPart(0), textPart('이상 가지고 있지 않아요')];
    case 'execution-max-daily-buys':
      return [textPart('하루에 최대 '), numberPart(0), textPart('까지만 주식을 담아요')];
    case 'execution-position-vs-liquidity':
      return [
        textPart('내가 사는 양이, 시장에서 '),
        numberPart(0),
        textPart(' 동안 사람들이 거래하는 평균 양의 '),
        numberPart(1),
        textPart('를 넘지 않게 조절해요'),
      ];
    case 'execution-sector-max-holdings':
      return [
        textPart('한 업종에 너무 쏠리지 않게 업종당 최대 '),
        numberPart(0),
        textPart('까지만 담아요'),
      ];
    case 'exit-atr-stop':
      return [
        textPart('한 종목의 '),
        numberPart(1),
        textPart(' 평균 변동선의 '),
        numberPart(0),
        textPart('만큼 떨어지면 팔아요'),
      ];
    case 'exit-trend-break':
      return [
        textPart('한 종목 가격이 '),
        numberPart(0),
        textPart(' 평균 주가보다 '),
        numberPart(1),
        textPart(' 연속 밑으로 떨어지면 팔아요'),
      ];
    case 'exit-max-hold-days':
      return [numberPart(0), textPart('이상 한 종목을 가지고 있지 않아요')];
    case 'exit-breakout-failure':
      return [textPart('종목이 '), numberPart(0), textPart(' 안에 훅 떨어지게 되면 팔아요')];
    case 'exit-no-progress':
      return [textPart('종목이 '), numberPart(0), textPart(' 내에 오르지 않으면 팔아요')];
    default:
      return splitLineByNumbers(expression.replace(/\s*=\s*1\s*$/, ''));
  }
};

const normalizePattern = (line: string) =>
  line.replace(/-?\d+(?:\.\d+)?/g, '#').replace(/\s+/g, '');

const findOptionForRule = (rule: StrategyRuleValue, options: FilterTemplateOption[]) => {
  if (rule.templateCode) {
    const byId = options.find((option) => option.id === rule.templateCode);
    if (byId) return byId;
  }
  const pattern = normalizePattern(rule.expression);
  return options.find((option) => normalizePattern(option.line) === pattern);
};

const getOptionDisplayGroupKind = (option: FilterTemplateOption): OptionDisplayGroupKind => {
  if (option.locked ?? false) return 'required';
  if (option.exclusiveGroup) return 'exclusive';
  return 'optional';
};

const createOptionDisplayGroups = (options: FilterTemplateOption[]): OptionDisplayGroup[] => {
  const groups = new Map<string, OptionDisplayGroup>();

  options.forEach((option) => {
    const kind = getOptionDisplayGroupKind(option);
    const groupId =
      option.displayGroupId ??
      (kind === 'required'
        ? '__required__'
        : kind === 'exclusive'
          ? `exclusive:${option.exclusiveGroup ?? option.id}`
          : '__optional__');
    const label =
      option.displayGroupLabel ??
      (kind === 'required'
        ? '기본 적용 항목'
        : kind === 'exclusive'
          ? '상호배타 선택 항목'
          : '직접 선택 항목');
    const description =
      option.displayGroupDescription ??
      (kind === 'required'
        ? '이 그룹은 기본 적용되며 값만 조정합니다.'
        : kind === 'exclusive'
          ? '이 그룹에서는 1개만 선택할 수 있습니다.'
          : '서로 독립적으로 선택할 수 있는 항목입니다.');

    const existing = groups.get(groupId);
    if (existing) {
      existing.options.push(option);
      return;
    }

    groups.set(groupId, {
      id: groupId,
      label,
      description,
      kind,
      options: [option],
    });
  });

  const groupOrder: Record<OptionDisplayGroupKind, number> = {
    required: 0,
    exclusive: 1,
    optional: 2,
  };

  return [...groups.values()].sort((left, right) => {
    if (groupOrder[left.kind] !== groupOrder[right.kind]) {
      return groupOrder[left.kind] - groupOrder[right.kind];
    }
    return 0;
  });
};

const formatDisplayNumber = (value: string): string => {
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) return value;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;

  // Percentage formatting
  if (!Number.isInteger(numeric) && numeric > -1 && numeric < 1 && numeric !== 0) {
    if (Math.abs(numeric) >= 0.0001) {
      return `${parseFloat((numeric * 100).toFixed(4))}%`;
    }
  }

  if (Number.isInteger(numeric)) return numeric.toLocaleString();
  return numeric
    .toString()
    .replace(/(\.\d*?[1-9])0+$/, '$1')
    .replace(/\.0+$/, '');
};

const normalizeStrategy = (value: Partial<StrategyMap> | null | undefined): StrategyMap => ({
  universe: Array.isArray(value?.universe)
    ? value.universe.map((rule) => ({
        ...rule,
        params: rule.params.map((param) => ({ ...param })),
      }))
    : [],
  entry: Array.isArray(value?.entry)
    ? value.entry.map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) }))
    : [],
  exit: Array.isArray(value?.exit)
    ? value.exit.map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) }))
    : [],
  regime: Array.isArray(value?.regime)
    ? value.regime.map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) }))
    : [],
  sizing: Array.isArray(value?.sizing)
    ? value.sizing.map((rule) => ({ ...rule, params: rule.params.map((param) => ({ ...param })) }))
    : [],
});

export type StrategyBoardProps = {
  visibleBlocks: DataBlock[];
  strategies: Record<string, StrategyMap>;
  selectedDataId: string | null;
  isSidebarOpen: boolean;
  activeSection: Section | null;
  canvasZoom: number;
  setSelectedDataId: (id: string) => void;
  setActiveSection: (section: Section | null, options?: { skipAutoFocus?: boolean }) => void;
  updateStrategyName: (id: string, strategyName: string) => void;
  updateDataSummary: (id: string, summary: string) => void;
  updateDataScope: (id: string, scope: Pick<DataBlock, 'universeMarkets' | 'sectorScope'>) => void;
  updateDataBuyPriority: (id: string, buyPriority: DataBlock['buyPriority']) => void;
  onEnterEditMode: (dataId: string) => void;
  onCompleteStrategy: (dataId: string) => void;
  onCancelStrategy?: (dataId: string) => void;
  onDeleteStrategy?: (dataId: string) => void;
  onOpenBacktestHistory?: (dataId: string) => void;
  savedStrategies: SavedStrategy[];
  applySavedStrategy: (dataId: string, savedStrategyId: string) => void;
  buyPriorityOptions: BuyPriorityTemplateOption[];
  filterTemplateOptionsBySection: Record<Section, FilterTemplateOption[]>;
  sectionPolicies: Record<Section, FilterSectionPolicyJson>;
  onApplyTemplateLine: (dataId: string, section: Section, option: FilterTemplateOption) => void;
  onReplaceTemplateLine: (
    dataId: string,
    section: Section,
    templateCode: string,
    toLine: string,
  ) => void;
  onRemoveTemplateLine: (dataId: string, section: Section, templateCode: string) => void;
  onReopenEditMode: (dataId: string, section?: Section) => void;
  setViewportRef: (dataId: string, el: HTMLDivElement | null) => void;
  lockedStrategyInfoByDataId?: Record<string, { modes: string[] }>;
};

export function StrategyBoard({
  visibleBlocks,
  strategies,
  selectedDataId,
  isSidebarOpen,
  activeSection,
  canvasZoom: _canvasZoom,
  setSelectedDataId,
  setActiveSection,
  updateStrategyName,
  updateDataSummary,
  updateDataScope,
  updateDataBuyPriority,
  onEnterEditMode,
  onCompleteStrategy,
  onCancelStrategy,
  onDeleteStrategy,
  onOpenBacktestHistory,
  savedStrategies,
  applySavedStrategy,
  buyPriorityOptions,
  filterTemplateOptionsBySection,
  sectionPolicies,
  onApplyTemplateLine,
  onReplaceTemplateLine,
  onRemoveTemplateLine,
  onReopenEditMode,
  setViewportRef,
  lockedStrategyInfoByDataId,
}: StrategyBoardProps) {
  const [infoOpenDataId, setInfoOpenDataId] = useState<string | null>(null);
  const [scopeOpenDataId, setScopeOpenDataId] = useState<string | null>(null);
  const [buyPriorityOpenDataId, setBuyPriorityOpenDataId] = useState<string | null>(null);
  const [completionFlowDataId, setCompletionFlowDataId] = useState<string | null>(null);
  const [replaceDropdownDataId, setReplaceDropdownDataId] = useState<string | null>(null);
  const [maxUnlockedSectionIndexByDataId, setMaxUnlockedSectionIndexByDataId] = useState<
    Record<string, number>
  >({});
  const [openAdvancedEditorBySection, setOpenAdvancedEditorBySection] = useState<
    Record<string, boolean>
  >({});
  const [templateDraftBySection, setTemplateDraftBySection] = useState<
    Record<string, TemplateDraft>
  >({});
  // 포커스 모드 상태 (2차 상세보기용)
  const [focusedSection, setFocusedSection] = useState<Section | null>(null);
  // 방금 완료 버튼을 눌렀는지 여부 (애니메이션용)
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);
  const [deleteConfirmDataId, setDeleteConfirmDataId] = useState<string | null>(null);

  const blockContainerRefMap = useRef<Record<string, HTMLDivElement | null>>({});
  const visibleBlockIdsKey = visibleBlocks.map((item) => item.id).join('|');
  const isAllBlocksCompletedCompact =
    visibleBlocks.length > 0 &&
    visibleBlocks.every((block) => block.isCompleted && block.mode === 'preset');
  void _canvasZoom;

  useEffect(() => {
    // 포커스 모드 닫기 (ESC 키)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusedSection(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!selectedDataId) return;
    const target = blockContainerRefMap.current[selectedDataId];
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selectedDataId, visibleBlockIdsKey]);

  return (
    <div
      data-tutorial-id="strategy-board-root"
      className={`hide-scrollbar mx-auto w-full max-w-[1440px] min-w-0 overflow-x-hidden px-4 ${isAllBlocksCompletedCompact ? 'overflow-visible' : 'h-full overflow-y-auto'}`}
    >
      <div className="space-y-3">
        {visibleBlocks.map((block) => {
          const safeStrategies = (strategies ?? {}) as Record<
            string,
            Partial<StrategyMap> | undefined
          >;
          const rowStrategy = normalizeStrategy(safeStrategies[block.id] ?? emptyStrategy());
          const rowCount = sections.reduce((sum, key) => sum + rowStrategy[key].length, 0);
          const lockInfo = lockedStrategyInfoByDataId?.[block.id];
          const isStrategyLocked = Boolean(lockInfo);
          const lockLabel = lockInfo
            ? `자동매매 ${lockInfo.modes.map((mode) => TRADING_MODE_LABELS[mode] ?? mode).join('/')} 사용 중`
            : null;
          const canEditInBoard =
            isSidebarOpen &&
            selectedDataId === block.id &&
            block.mode === 'custom' &&
            !isStrategyLocked;
          const isCompact = Boolean(block.isCompleted) && !canEditInBoard;
          const isAnyBlockEditing = visibleBlocks.some(
            (b) =>
              isSidebarOpen && selectedDataId === b.id && b.mode === 'custom' && !b.isCompleted,
          );
          const isOtherEditing = isAnyBlockEditing && !canEditInBoard;
          const optionsBySection = filterTemplateOptionsBySection;

          const getSectionIcon = (section: Section) => {
            switch (section) {
              case 'universe':
                return Globe;
              case 'entry':
                return Target;
              case 'regime':
                return TrendingUp;
              case 'sizing':
                return LayoutDashboard;
              case 'exit':
                return Flag;
              default:
                return Info;
            }
          };

          // 완료된 전략 → 미니 카드 (Pipeline UI)
          if (isCompact) {
            return (
              <div
                key={block.id}
                ref={(el) => {
                  blockContainerRefMap.current[block.id] = el;
                }}
                className={`group relative w-full rounded-3xl border border-[#E8E0D4] bg-[#FAF8F5] p-5 shadow-sm transition-all hover:border-[#D8D0C4] hover:shadow-md ${isOtherEditing ? 'pointer-events-none opacity-40' : isStrategyLocked ? 'cursor-not-allowed bg-zinc-50' : 'cursor-pointer'} ${block.id === justCompletedId ? 'animate-in fade-in slide-in-from-bottom-4 duration-700' : ''}`}
                onClick={() => {
                  if (!isOtherEditing && !isStrategyLocked) {
                    onEnterEditMode(block.id);
                  }
                }}
              >
                {/* 상단 정보 영역 (베이지 배경 쉘에 직접 위치) */}
                <div className="mb-5 flex items-start justify-between">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-[17px] font-extrabold tracking-tight text-[#4A3F35]">
                      {block.strategyName}
                    </h3>
                    <div className="flex items-center gap-2">
                      {lockLabel && (
                        <span className="rounded border border-rose-100 bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-600">
                          {lockLabel}
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-[#7A6D5E]/80">
                        우선순위: {formatBuyPrioritySummary(block.buyPriority, buyPriorityOptions)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rounded-full border border-[#D4C9B8]/60 bg-white/80 px-4 py-1.5 text-[10.5px] font-bold text-[#7A6D5E] shadow-sm backdrop-blur-sm transition-colors hover:bg-white hover:text-[#4A3F35]"
                  >
                    상세 보기
                  </button>
                </div>

                {/* 5컬럼 레이아웃 영역 (베이지 네모 레이어 제거 후 일체화) */}
                <div className="relative">
                  {isStrategyLocked && (
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-[70] mb-2 w-max -translate-x-1/2 translate-y-[-4px] rounded-xl bg-[var(--color-oatmeal-brown)] px-3 py-1.5 text-[11px] font-bold text-white opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                      실행중인 전략은 변경할 수 없습니다.
                      <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[var(--color-oatmeal-brown)]" />
                    </div>
                  )}

                  <div className="flex w-full items-stretch gap-1">
                    {sections.map((s, sIdx) => {
                      const rules = rowStrategy[s];
                      const tone = sectionCardTone[s];
                      const meta = sectionMeta[s];
                      const options = optionsBySection[s] ?? [];
                      const isLast = sIdx === sections.length - 1;

                      return (
                        <React.Fragment key={`${block.id}-view-group-${s}`}>
                          <div
                            className={`flex min-h-[160px] flex-1 flex-col rounded-2xl p-3 transition-colors ${tone.body}`}
                          >
                            {/* 섹션 헤더 (Dot + Title + Subtitle) */}
                            <div className="mb-4 flex items-start gap-2 px-1">
                              <span
                                className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full shadow-sm"
                                style={{ backgroundColor: tone.dotColor }}
                              />
                              <div className="flex flex-col overflow-hidden">
                                <span className="text-[12px] leading-snug font-extrabold tracking-tight break-keep text-zinc-900">
                                  {tone.title}
                                </span>
                                <span className="mt-0.5 text-[9px] font-bold break-keep text-zinc-500/80">
                                  {meta.label}
                                </span>
                              </div>
                            </div>

                            {/* 섹션 바디 */}
                            <div
                              className={`flex flex-1 flex-col gap-2 rounded-2xl border border-zinc-200/50 ${tone.row} p-2.5 shadow-sm`}
                            >
                              {rules.length === 0 ? (
                                <div className="flex flex-1 items-center justify-center py-6">
                                  <span className="text-[10px] font-bold text-zinc-400 italic opacity-40">
                                    등록된 필터 없음
                                  </span>
                                </div>
                              ) : (
                                rules.map((rule, ruleIdx) => {
                                  const summary = formatKoreanLine(rule.expression, options);
                                  const option = findOptionForRule?.(rule, options);
                                  const title = option?.summaryName || rule.templateCode || '필터';

                                  return (
                                    <div
                                      key={`${block.id}-view-${s}-${ruleIdx}`}
                                      className="flex flex-col gap-0.5 rounded-xl border-2 bg-white px-2.5 py-1.5 shadow-sm transition-all hover:shadow-md"
                                      style={{ borderColor: tone.dotColor }}
                                    >
                                      <div
                                        className={`text-[11px] leading-tight font-extrabold ${tone.value}`}
                                      >
                                        {title}
                                      </div>
                                      <div className="line-clamp-2 text-[9.5px] leading-relaxed font-medium text-zinc-500">
                                        {summary}
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                          {!isLast && (
                            <div className="flex w-6 flex-shrink-0 items-center justify-center self-stretch pt-12 opacity-40">
                              <ChevronRight size={16} className="text-[#A09888]" />
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          }

          // 편집/생성 중인 전략 → 풀사이즈
          const lockedEditSection = canEditInBoard ? (block.editingSection ?? null) : null;
          const isSingleSectionEdit = canEditInBoard && lockedEditSection !== null;
          const effectiveActiveSection = lockedEditSection ?? activeSection;
          const activeSectionIndex = effectiveActiveSection
            ? sections.indexOf(effectiveActiveSection)
            : -1;
          const hasCompletedOnce = Boolean(block.hasCompletedOnce);
          const isEditMode = hasCompletedOnce;
          const maxUnlockedSectionIndex = canEditInBoard
            ? Math.max(
                maxUnlockedSectionIndexByDataId[block.id] ?? Math.max(activeSectionIndex, 0),
                activeSectionIndex >= 0 ? activeSectionIndex : 0,
              )
            : activeSectionIndex;
          const isRevisitingInCreateModeGlobal =
            canEditInBoard &&
            !isEditMode &&
            activeSectionIndex >= 0 &&
            activeSectionIndex < maxUnlockedSectionIndex;
          const selectableStrategies = savedStrategies.filter(
            (item) => item.id !== block.savedStrategyId,
          );
          const canCompleteStrategy = sections.every((section) => {
            const policy = sectionPolicies[section];
            const count = rowStrategy[section].length;
            return (
              count >= (policy?.minSelectable ?? 0) &&
              count <= (policy?.maxSelectable ?? Number.MAX_SAFE_INTEGER)
            );
          });
          const isCompletionFlowActive = completionFlowDataId === block.id;

          const activateSection = (section: Section): boolean => {
            if (block.isCompleted || (isSingleSectionEdit && lockedEditSection !== section)) {
              onReopenEditMode(block.id, section);
              return true;
            }
            // 편집 모드: 섹션 자유 이동 허용
            if (isEditMode && canEditInBoard) {
              onReopenEditMode(block.id, section);
              return true;
            }
            // 생성 모드: 이전 단계(및 현재 단계)는 클릭으로 이동 허용, 미래 단계만 차단
            if (canEditInBoard && !isSingleSectionEdit) {
              const targetSectionIndex = sections.indexOf(section);
              if (maxUnlockedSectionIndex >= 0 && targetSectionIndex > maxUnlockedSectionIndex) {
                return false;
              }
            }
            setSelectedDataId(block.id);
            setActiveSection(section);
            return true;
          };

          return (
            <div
              key={block.id}
              ref={(el) => {
                blockContainerRefMap.current[block.id] = el;
              }}
              className="relative flex w-full items-start justify-center"
            >
              <div
                data-tutorial-id={selectedDataId === block.id ? 'strategy-card-primary' : undefined}
                className={`w-full min-w-0 rounded-3xl border ${isCompact ? 'p-2.5' : 'p-5'} ${selectedDataId === block.id ? 'border-[#D8D0C4] bg-[#FAF8F5] shadow-lg ring-1 ring-[#D8D0C4]/20' : 'border-[#E8E0D4] bg-[#FAF8F5]'} ${block.id === justCompletedId ? 'animate-in fade-in slide-in-from-bottom-4 duration-700' : ''}`}
                onClick={() => setSelectedDataId(block.id)}
              >
                {isStrategyLocked && (
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-[70] mb-2 w-max -translate-x-1/2 translate-y-[-4px] rounded-xl bg-[var(--color-oatmeal-brown)] px-3 py-1.5 text-[11px] font-bold text-white opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    실행중인 전략은 변경할 수 없습니다.
                    <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[var(--color-oatmeal-brown)]" />
                  </div>
                )}
                <div className={isCompact ? 'mb-2' : 'mb-5'}>
                  <div
                    className={`flex items-center justify-between ${canEditInBoard && isEditMode ? 'cursor-pointer rounded-lg px-1 py-0.5 transition-colors hover:bg-[#F5F0EA]' : ''}`}
                    onClick={(e) => {
                      if (!canEditInBoard || !isEditMode) return;
                      // input이나 버튼을 직접 클릭한 경우 무시
                      const target = e.target as HTMLElement;
                      if (
                        target.tagName === 'INPUT' ||
                        target.tagName === 'BUTTON' ||
                        target.closest('button')
                      )
                        return;
                      onReopenEditMode(block.id);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {canEditInBoard ? (
                        <input
                          type="text"
                          value={block.strategyName}
                          onChange={(e) => updateStrategyName(block.id, e.target.value)}
                          className="w-[240px] border-b border-transparent bg-transparent text-[17px] font-extrabold text-zinc-900 transition-colors outline-none placeholder:text-zinc-400 hover:border-zinc-300 focus:border-[var(--color-oatmeal-brown)]"
                          placeholder="전략 이름"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <div
                          className={`${isCompact ? 'text-sm' : 'text-[17px]'} font-extrabold text-zinc-900`}
                        >
                          {block.strategyName}
                        </div>
                      )}
                      {block.isCompleted && (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          완료
                        </span>
                      )}
                      {lockLabel && (
                        <span className="rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                          {lockLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {!canEditInBoard && !hasCompletedOnce && !isStrategyLocked && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReplaceDropdownDataId((prev) =>
                              prev === block.id ? null : block.id,
                            );
                          }}
                          className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                        >
                          전략 교체
                        </button>
                      )}

                      {canEditInBoard && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCompletionFlowDataId(null);
                              setInfoOpenDataId((prev) => (prev === block.id ? null : block.id));
                              setScopeOpenDataId((prev) => (prev === block.id ? null : prev));
                              setBuyPriorityOpenDataId((prev) => (prev === block.id ? null : prev));
                            }}
                            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                          >
                            정보 수정
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCompletionFlowDataId(null);
                              setBuyPriorityOpenDataId((prev) =>
                                prev === block.id ? null : block.id,
                              );
                              setInfoOpenDataId((prev) => (prev === block.id ? null : prev));
                              setScopeOpenDataId((prev) => (prev === block.id ? null : prev));
                            }}
                            data-tutorial-id="strategy-buy-priority-button"
                            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                          >
                            우선순위 선택
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCompletionFlowDataId(null);
                              setScopeOpenDataId((prev) => (prev === block.id ? null : block.id));
                              setInfoOpenDataId((prev) => (prev === block.id ? null : prev));
                              setBuyPriorityOpenDataId((prev) => (prev === block.id ? null : prev));
                            }}
                            data-tutorial-id="strategy-scope-button"
                            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                          >
                            종목/업종 선택
                          </button>

                          {hasCompletedOnce && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenBacktestHistory?.(block.id);
                              }}
                              className="flex items-center justify-center rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50"
                            >
                              <History size={12} className="mr-1" />
                              히스토리
                            </button>
                          )}
                        </>
                      )}

                      {hasCompletedOnce && canEditInBoard && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmDataId(block.id);
                          }}
                          className="flex items-center justify-center rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-xs text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 size={12} className="mr-1" />
                          삭제
                        </button>
                      )}

                      {canEditInBoard && !hasCompletedOnce && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCancelStrategy?.(block.id);
                          }}
                          className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                        >
                          취소
                        </button>
                      )}

                      {canEditInBoard && hasCompletedOnce && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setJustCompletedId(block.id);
                            setTimeout(() => setJustCompletedId(null), 1000);
                            onCompleteStrategy(block.id);
                          }}
                          className="rounded-md border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-900 hover:bg-white"
                        >
                          완료
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[11px] font-medium text-zinc-400">
                      우선순위: {formatBuyPrioritySummary(block.buyPriority, buyPriorityOptions)}
                    </span>
                  </div>

                  {replaceDropdownDataId === block.id && !canEditInBoard && !isStrategyLocked && (
                    <div className="mt-2 max-h-40 overflow-y-auto rounded-md border border-zinc-200 bg-zinc-50 p-1 shadow-lg">
                      {selectableStrategies.length === 0 ? (
                        <div className="px-2 py-1 text-xs text-zinc-400">
                          교체 가능한 전략이 없습니다.
                        </div>
                      ) : (
                        selectableStrategies.map((item) => (
                          <button
                            key={`replace-${block.id}-${item.id}`}
                            type="button"
                            onClick={() => {
                              applySavedStrategy(block.id, item.id);
                              setReplaceDropdownDataId(null);
                            }}
                            className="mb-1 w-full rounded border border-zinc-200 bg-white px-2 py-1.5 text-left hover:bg-zinc-100"
                          >
                            <div className="text-xs font-semibold text-zinc-900">{item.name}</div>
                            <div className="text-[11px] text-zinc-400">{item.updatedAt}</div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div
                  ref={(el) => setViewportRef(block.id, el)}
                  className={`relative mt-2 p-4 ${isCompact ? 'overflow-hidden' : 'cursor-pointer overflow-visible'}`}
                  onClick={(e) => {
                    if (!isEditMode || !canEditInBoard) return;
                    if (e.target === e.currentTarget) {
                      onReopenEditMode(block.id);
                    }
                  }}
                >
                  {/* 포커스 모드 헤더 */}
                  {focusedSection && canEditInBoard && (
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-[11px] text-[#A09888]">
                        포커스 모드 —{' '}
                        <span className="font-bold text-zinc-700">
                          {sectionMeta[focusedSection].code}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setFocusedSection(null)}
                        className="flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-50"
                      >
                        <X className="h-3 w-3" /> 전체 보기
                      </button>
                    </div>
                  )}
                  <div
                    className={`flex w-full ${focusedSection ? 'gap-0.5' : 'gap-1'}`}
                    data-tutorial-id={
                      selectedDataId === block.id ? 'strategy-section-grid' : undefined
                    }
                    onClick={(e) => {
                      if (!isEditMode || !canEditInBoard) return;
                      if (e.target === e.currentTarget) {
                        onReopenEditMode(block.id);
                      }
                    }}
                  >
                    {sections.map((section, idx) => {
                      const rules = rowStrategy[section];
                      const lines = rules.map((rule) => rule.expression);
                      const isCurrentSection = canEditInBoard && effectiveActiveSection === section;
                      const currentSectionIndex = sections.indexOf(section);
                      const isPastSection =
                        canEditInBoard &&
                        !isSingleSectionEdit &&
                        !isEditMode &&
                        activeSectionIndex >= 0 &&
                        currentSectionIndex < activeSectionIndex;
                      const isNonActiveEditSection =
                        canEditInBoard && isEditMode && !isCurrentSection;
                      const isNonActiveRevisitSection =
                        isRevisitingInCreateModeGlobal &&
                        activeSectionIndex >= 0 &&
                        currentSectionIndex !== activeSectionIndex &&
                        currentSectionIndex <= maxUnlockedSectionIndex;
                      const isFutureSection =
                        canEditInBoard &&
                        !isSingleSectionEdit &&
                        !isEditMode &&
                        maxUnlockedSectionIndex >= 0 &&
                        currentSectionIndex > maxUnlockedSectionIndex;
                      const tone = sectionCardTone[section];
                      const pickerKey = `${block.id}:${section}`;
                      const options = filterTemplateOptionsBySection[section] ?? [];
                      const entryOptions = filterTemplateOptionsBySection.entry ?? [];
                      const hasBreakoutEntrySelected = rowStrategy.entry.some((rule) => {
                        const matchedEntryOption = findOptionForRule(rule, entryOptions);
                        return (
                          (matchedEntryOption?.id ?? rule.templateCode) ===
                          'ranking-breakout-confirmation'
                        );
                      });
                      const optionGroups = createOptionDisplayGroups(options);
                      const policy = sectionPolicies[section];
                      const maxFilters = policy?.maxSelectable ?? options.length;
                      const minFilters = policy?.minSelectable ?? 0;
                      const isSectionFull = rules.length >= maxFilters;
                      const isSectionSatisfied =
                        rules.length >= minFilters && rules.length <= maxFilters;
                      const isRevisitingInCreateMode =
                        !isEditMode && currentSectionIndex < maxUnlockedSectionIndex;
                      const isAdvancedOpen = Boolean(openAdvancedEditorBySection[pickerKey]);
                      const nextSectionIndex = currentSectionIndex + 1;
                      const hasNextSection = nextSectionIndex < sections.length;

                      const openTemplatePicker = (seedRule?: StrategyRuleValue) => {
                        const targetRule = seedRule ?? rules[0];
                        setOpenAdvancedEditorBySection((prev) => ({
                          ...prev,
                          [pickerKey]: false,
                        }));

                        if (!targetRule || !targetRule.templateCode) {
                          setTemplateDraftBySection((prev) => {
                            const next = { ...prev };
                            delete next[pickerKey];
                            return next;
                          });
                          return;
                        }

                        const targetOption = options.find(
                          (option) => option.id === targetRule.templateCode,
                        );
                        if (!targetOption) return;
                        const parsed = parseTemplateNumbersStrict(
                          targetRule.expression,
                          targetOption,
                        );
                        if (parsed.error) {
                          window.alert(
                            `[${targetOption.summaryName}] 필터 표현식 오류: ${parsed.error}\n현재 값: ${targetRule.expression}`,
                          );
                          return;
                        }
                        setTemplateDraftBySection((prev) => ({
                          ...prev,
                          [pickerKey]: {
                            templateId: targetRule.templateCode as string,
                            optionLine: targetRule.expression,
                            numbers: parsed.numbers,
                            activeNumberIndex: null,
                          },
                        }));
                      };

                      const goToNextSection = () => {
                        if (!hasNextSection) return;
                        const next = sections[nextSectionIndex];
                        const scrollNextSectionToBottom = () => {
                          const selector = `[data-tutorial-id="strategy-section-${next}"]`;
                          const scrollWithRetry = (remaining: number) => {
                            const target = document.querySelector(selector);
                            if (target instanceof HTMLElement) {
                              target.scrollIntoView({
                                behavior: 'smooth',
                                block: 'end',
                                inline: 'nearest',
                              });
                              return;
                            }
                            if (remaining <= 0) return;
                            window.requestAnimationFrame(() => scrollWithRetry(remaining - 1));
                          };
                          // 섹션 전환 렌더 이후 높이가 확정된 뒤 스크롤합니다.
                          window.requestAnimationFrame(() => {
                            window.requestAnimationFrame(() => scrollWithRetry(4));
                          });
                        };
                        setMaxUnlockedSectionIndexByDataId((prev) => ({
                          ...prev,
                          [block.id]: Math.max(
                            prev[block.id] ?? maxUnlockedSectionIndex,
                            nextSectionIndex,
                          ),
                        }));
                        setFocusedSection(next);
                        setActiveSection(next);
                        scrollNextSectionToBottom();
                      };

                      const saveCurrentSection = (options?: {
                        returnToLatestUnlocked?: boolean;
                        moveToNextIfAvailable?: boolean;
                      }) => {
                        setOpenAdvancedEditorBySection((prev) => ({
                          ...prev,
                          [pickerKey]: false,
                        }));
                        setTemplateDraftBySection((prev) => {
                          const next = { ...prev };
                          delete next[pickerKey];
                          return next;
                        });
                        setFocusedSection(null);
                        if (options?.moveToNextIfAvailable && hasNextSection) {
                          const nextSection = sections[nextSectionIndex];
                          setActiveSection(nextSection);
                          return;
                        }
                        if (options?.returnToLatestUnlocked && maxUnlockedSectionIndex >= 0) {
                          const latestUnlocked = sections[maxUnlockedSectionIndex];
                          setActiveSection(latestUnlocked);
                        }
                      };

                      // 포커스 모드(2차 상세) 너비 계산 (기존 80% -> 50% -> 42%)
                      const isFocused = focusedSection === section && canEditInBoard;
                      // 포커스된 다른 섹션이 있을 때 현재 섹션은 minimized 상태지만,
                      // 픽셀 레벨로 최소화하지 않고 남은 공간을 나누어 가로 모드로 유지.
                      const isMinimized = focusedSection !== null && !isFocused && canEditInBoard;
                      const sectionFlexStyle: React.CSSProperties =
                        focusedSection && canEditInBoard
                          ? isFocused
                            ? { flex: '0 0 42%', minWidth: 0 }
                            : { flex: '1 1 0%', minWidth: 0 }
                          : { flex: '1 1 0%', minWidth: 0 };

                      return (
                        <React.Fragment key={`${block.id}:${section}`}>
                          <div
                            data-tutorial-id={
                              selectedDataId === block.id
                                ? `strategy-section-${section}`
                                : undefined
                            }
                            className={`relative flex h-full touch-none flex-col overflow-hidden rounded-2xl transition-all duration-500 ease-in-out ${isMinimized ? 'p-1' : 'p-3'} ${isMinimized ? 'bg-transparent' : tone.body}`}
                            style={{ ...sectionFlexStyle, opacity: isFutureSection ? 0.62 : 1 }}
                          >
                            {/* 섹션 헤더 — 클릭 시 포커스 토글 */}
                            <div
                              className={`mb-3 flex items-start gap-2 rounded-lg px-1.5 py-1.5 transition-colors duration-150 ${canEditInBoard ? 'cursor-pointer hover:bg-white/40' : ''} ${isFocused ? 'bg-white/60 shadow-sm' : ''}`}
                              onClick={() => {
                                if (!canEditInBoard) return;
                                setFocusedSection((prev) => (prev === section ? null : section));
                              }}
                            >
                              <span
                                className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full shadow-sm"
                                style={{ backgroundColor: tone.dotColor }}
                              />
                              <div className="flex flex-col">
                                {/* 헤더 제목: 여러 줄로 보이더라도 글자가 잘리지 않도록 줄바꿈 처리 */}
                                <span className="text-[11.5px] leading-snug font-extrabold tracking-tight break-keep text-zinc-900 md:text-[12px]">
                                  {tone.title}
                                </span>
                                {/* 작은 서브타이틀 (ex: 투자 대상) */}
                                <span className="mt-0.5 text-[9px] font-bold break-keep text-zinc-500/80">
                                  {sectionMeta[section].label}
                                </span>
                              </div>
                            </div>
                            <div
                              className={`relative flex flex-1 flex-col overflow-x-hidden overflow-y-auto rounded-xl transition-opacity duration-200 ${isCurrentSection && !isFocused ? 'ring-2 ring-white/60' : ''}`}
                            >
                              {canEditInBoard ? (
                                <div
                                  className="relative z-10 flex flex-1 flex-col px-2 py-1.5"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {isFutureSection ? (
                                    <div className="flex h-full items-center justify-center rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-500">
                                      이전 단계 선택 후 진행
                                    </div>
                                  ) : isMinimized ? (
                                    <div className="flex flex-col items-start gap-2 p-1">
                                      {rules.map((rule, idx) => {
                                        const matchedOption = findOptionForRule(rule, options);
                                        const title =
                                          matchedOption?.summaryName ||
                                          rule.templateCode ||
                                          '선택된 필터';
                                        return (
                                          <div
                                            key={`min-${idx}`}
                                            onClick={() => setFocusedSection(section)}
                                            className="cursor-pointer rounded-full border px-2 py-1 text-center text-[10px] leading-snug font-bold break-keep shadow-sm transition-colors hover:opacity-80"
                                            style={{
                                              backgroundColor: `${tone.dotColor}14`,
                                              borderColor: `${tone.dotColor}55`,
                                              color: tone.dotColor,
                                            }}
                                          >
                                            {title}
                                          </div>
                                        );
                                      })}
                                      {rules.length === 0 && (
                                        <div className="py-2 text-center text-[10px] text-zinc-400">
                                          선택 없음
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="space-y-1.5">
                                      <div className="space-y-3">
                                        {optionGroups.map((group) => {
                                          const shouldShowGroupShell = group.kind !== 'optional';
                                          const groupBadgeClass =
                                            group.kind === 'required'
                                              ? 'border-[#C4A882]/40 bg-[#FAF8F5] text-[#C4A882]'
                                              : group.kind === 'exclusive'
                                                ? 'border-[#d99176]/40 bg-[#FAF8F5] text-[#d99176]'
                                                : 'border-zinc-200 bg-zinc-50 text-zinc-600';
                                          const groupBadgeLabel =
                                            group.kind === 'required'
                                              ? '필수'
                                              : group.kind === 'exclusive'
                                                ? '택1'
                                                : '선택';

                                          return (
                                            <div
                                              key={`${pickerKey}-group-${group.id}`}
                                              className={shouldShowGroupShell ? 'space-y-1.5' : ''}
                                            >
                                              {shouldShowGroupShell && (
                                                <div className="flex items-center justify-between px-1">
                                                  <div className="flex-1 pr-2">
                                                    <div className="text-[10px] leading-tight font-medium text-zinc-500/80">
                                                      {group.description}
                                                    </div>
                                                  </div>
                                                  <span
                                                    className={`shrink-0 rounded-[4px] border px-1.5 py-0.5 text-[9px] font-bold ${groupBadgeClass}`}
                                                  >
                                                    {groupBadgeLabel}
                                                  </span>
                                                </div>
                                              )}
                                              <div
                                                className={`space-y-2.5 ${shouldShowGroupShell ? 'rounded-xl border border-white/60 bg-white/40 p-2 shadow-sm' : ''}`}
                                              >
                                                {group.options.map((option) => {
                                                  const selectedRule = rules.find((rule) => {
                                                    const matchedOption = findOptionForRule(
                                                      rule,
                                                      options,
                                                    );
                                                    return matchedOption?.id === option.id;
                                                  });
                                                  const isOptionSelected = Boolean(selectedRule);
                                                  const isRequiredOption = option.locked ?? false;
                                                  const displayedExpression =
                                                    selectedRule?.expression ?? option.line;
                                                  const conflictingExclusiveRule =
                                                    option.exclusiveGroup
                                                      ? rules.find((rule) => {
                                                          const matchedOption = findOptionForRule(
                                                            rule,
                                                            options,
                                                          );
                                                          return (
                                                            matchedOption != null &&
                                                            matchedOption.exclusiveGroup ===
                                                              option.exclusiveGroup &&
                                                            matchedOption.id !== option.id
                                                          );
                                                        })
                                                      : undefined;
                                                  const isDisabledByLimit =
                                                    !isOptionSelected &&
                                                    !conflictingExclusiveRule &&
                                                    isSectionFull;
                                                  const isBlockedByDependency =
                                                    section === 'exit' &&
                                                    option.id === 'exit-breakout-failure' &&
                                                    !hasBreakoutEntrySelected &&
                                                    !isOptionSelected;
                                                  const isBlockedOption =
                                                    (isDisabledByLimit || isBlockedByDependency) &&
                                                    !isOptionSelected;
                                                  const parseResult = isOptionSelected
                                                    ? parseTemplateNumbersStrict(
                                                        displayedExpression,
                                                        option,
                                                      )
                                                    : null;
                                                  const parseError = parseResult?.error ?? null;
                                                  const showOptionStateBadge = isRequiredOption;
                                                  const optionStateLabel = '필수';
                                                  const optionStateClass =
                                                    'border-amber-200 bg-amber-50 text-amber-700';
                                                  const readableParts = toReadableLineParts(
                                                    option,
                                                    displayedExpression,
                                                  );

                                                  // AND 커넥터
                                                  const optionIndex = group.options.indexOf(option);
                                                  const hasPreviousSelected =
                                                    optionIndex > 0 &&
                                                    group.options
                                                      .slice(0, optionIndex)
                                                      .some((prevOpt) => {
                                                        return rules.some((rule) => {
                                                          const mo = findOptionForRule(
                                                            rule,
                                                            options,
                                                          );
                                                          return mo?.id === prevOpt.id;
                                                        });
                                                      });
                                                  const showAndConnector =
                                                    isOptionSelected && hasPreviousSelected;

                                                  const handleCardInteraction = (
                                                    e: React.MouseEvent,
                                                  ) => {
                                                    e.stopPropagation();
                                                    if (isDisabledByLimit || isBlockedByDependency)
                                                      return;

                                                    // 1차 상세보기(보드) 상태일 때 누르면 2차상세보기(포커스)로 진입
                                                    if (!isFocused) {
                                                      // 클릭 시 해당 조건이 선택되지 않은 상태라면 가볍게 선택 처리를 같이 해줄 수도 있음.
                                                      if (!isOptionSelected)
                                                        onApplyTemplateLine(
                                                          block.id,
                                                          section,
                                                          option,
                                                        );
                                                      setFocusedSection(section);
                                                      return;
                                                    }

                                                    // 이미 포커스 상태라면 클릭 시 활성화/비활성화 토글
                                                    if (isFocused) {
                                                      // 인풋 자체를 누른게 아니라 빈 공간을 누른 경우 처리
                                                      const target = e.target as HTMLElement;
                                                      if (
                                                        target.tagName !== 'INPUT' &&
                                                        target.tagName !== 'SELECT'
                                                      ) {
                                                        if (!isOptionSelected) {
                                                          onApplyTemplateLine(
                                                            block.id,
                                                            section,
                                                            option,
                                                          );
                                                        } else if (!isRequiredOption) {
                                                          onRemoveTemplateLine(
                                                            block.id,
                                                            section,
                                                            option.id,
                                                          );
                                                        }
                                                      }
                                                    }
                                                  };

                                                  const handleInlineValueChange = (
                                                    indexToUpdate: number,
                                                    newVal: string,
                                                  ) => {
                                                    if (!isOptionSelected) return;
                                                    // 현재 값 파싱
                                                    const currentNums =
                                                      parseTemplateNumbersStrict(
                                                        displayedExpression,
                                                        option,
                                                      ).numbers || fallbackTemplateNumbers(option);
                                                    const newNumbers = [...currentNums];
                                                    newNumbers[indexToUpdate] = newVal;

                                                    // 즉각 반영 (부모 State 업데이트)
                                                    const replacedLine = replaceTemplateNumbers(
                                                      option.line,
                                                      option,
                                                      newNumbers,
                                                    ).trim();
                                                    if (replacedLine) {
                                                      onReplaceTemplateLine(
                                                        block.id,
                                                        section,
                                                        option.id,
                                                        replacedLine,
                                                      );
                                                    }
                                                  };

                                                  return (
                                                    <React.Fragment
                                                      key={`${section}-${group.id}-${option.id}`}
                                                    >
                                                      <div
                                                        aria-disabled={isBlockedOption}
                                                        className={`relative w-full rounded-2xl text-left transition-all duration-200 ${
                                                          isOptionSelected
                                                            ? 'border-2 bg-white'
                                                            : isDisabledByLimit
                                                              ? 'cursor-not-allowed border-2 border-transparent bg-white/60 opacity-50'
                                                              : 'cursor-pointer border-2 border-transparent bg-white hover:border-[#E8E0D4]'
                                                        }`}
                                                        style={
                                                          isOptionSelected
                                                            ? { borderColor: tone.dotColor }
                                                            : undefined
                                                        }
                                                        onClick={handleCardInteraction}
                                                      >
                                                        {/* AND 커넥터 */}
                                                        {showAndConnector && (
                                                          <div className="absolute -top-[12px] left-6 z-10 flex h-[12px] flex-col items-center justify-end">
                                                            <div className="h-full w-[1px] bg-[#D4C9B8]" />
                                                            <div className="absolute top-[100%] -translate-y-1/2 rounded-full border border-[#D4C9B8] bg-[#FAF8F5] px-2 py-0.5 text-[9px] font-extrabold tracking-widest text-[#A09888] shadow-sm">
                                                              AND
                                                            </div>
                                                          </div>
                                                        )}

                                                        {/* 내부 여백 */}
                                                        <div className="flex flex-col gap-1.5 p-3">
                                                          <div className="flex items-center gap-1.5">
                                                            <div
                                                              className={`truncate text-[10.5px] leading-tight font-extrabold ${tone.value}`}
                                                            >
                                                              {option.summaryName}
                                                            </div>
                                                            {showOptionStateBadge && (
                                                              <span
                                                                className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-semibold ${optionStateClass}`}
                                                              >
                                                                {optionStateLabel}
                                                              </span>
                                                            )}
                                                            <div className="flex-1" />
                                                            {isOptionSelected &&
                                                              !isRequiredOption &&
                                                              isFocused && (
                                                                <button
                                                                  type="button"
                                                                  onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    onRemoveTemplateLine(
                                                                      block.id,
                                                                      section,
                                                                      option.id,
                                                                    );
                                                                  }}
                                                                  className="shrink-0 rounded bg-rose-50 p-1 text-rose-500 transition hover:bg-rose-100"
                                                                  aria-label="조건 제거"
                                                                >
                                                                  <X className="h-2.5 w-2.5" />
                                                                </button>
                                                              )}
                                                          </div>

                                                          {/* 모드 분기 1: 1차 상세보기 보드 형태 (!isFocused) - 수정 불가, 가독성 텍스트만 표시 */}
                                                          {!isFocused && (
                                                            <div className="text-[11px] leading-snug break-keep text-[#999]">
                                                              {readableParts
                                                                .map((p) => p.value)
                                                                .join('')}
                                                            </div>
                                                          )}

                                                          {/* 모드 분기 2: 2차 상세보기 포커스 형태 (isFocused) + 선택 안 됨 */}
                                                          {isFocused && !isOptionSelected && (
                                                            <div className="text-[12px] leading-snug font-normal break-keep text-zinc-500">
                                                              {readableParts
                                                                .map((p) => p.value)
                                                                .join('')}
                                                            </div>
                                                          )}

                                                          {/* 모드 분기 3: 2차 상세보기 포커스 형태 (isFocused) + 선택됨 -> 즉각 인라인 수정 UI 노출! */}
                                                          {isFocused && isOptionSelected && (
                                                            <div className="mt-1 flex flex-wrap items-center gap-x-0 gap-y-1 text-[12px] leading-8 font-medium text-zinc-700">
                                                              {(() => {
                                                                let ni = 0;
                                                                return readableParts.map(
                                                                  (part, pi) => {
                                                                    if (part.kind === 'text') {
                                                                      return (
                                                                        <span
                                                                          key={`ed-t-${pi}`}
                                                                          className="whitespace-pre-wrap"
                                                                        >
                                                                          {part.value}
                                                                        </span>
                                                                      );
                                                                    }
                                                                    const ci = ni++;
                                                                    const presets =
                                                                      option.presets?.[ci] ?? [];
                                                                    // 현재 컴포넌트 마운트 값 가져오기 (잘못되었으면 fallback)
                                                                    const curVal =
                                                                      parseTemplateNumbersStrict(
                                                                        displayedExpression,
                                                                        option,
                                                                      ).numbers[ci] ??
                                                                      presets[0] ??
                                                                      '';
                                                                    const isFirst = ci === 0;
                                                                    const inputCls = `mx-0.5 inline-block rounded-md border bg-[#FAF8F5] px-1.5 py-0.5 text-[11px] font-semibold text-[#7A5D3B] align-middle focus:outline-none focus:ring-1 focus:ring-[#d99176] ${
                                                                      isFirst
                                                                        ? 'border-[#d99176] ring-1 ring-[#d99176]/40'
                                                                        : 'border-[#C4A882]'
                                                                    }`;
                                                                    if (presets.length > 0) {
                                                                      return (
                                                                        <select
                                                                          key={`ed-s-${pi}`}
                                                                          value={curVal}
                                                                          onChange={(e) =>
                                                                            handleInlineValueChange(
                                                                              ci,
                                                                              e.target.value,
                                                                            )
                                                                          }
                                                                          onClick={(e) =>
                                                                            e.stopPropagation()
                                                                          }
                                                                          className={inputCls}
                                                                        >
                                                                          {presets.map((p) => (
                                                                            <option
                                                                              key={p}
                                                                              value={p}
                                                                            >
                                                                              {formatDisplayNumber(
                                                                                p,
                                                                              )}
                                                                            </option>
                                                                          ))}
                                                                        </select>
                                                                      );
                                                                    }
                                                                    return (
                                                                      <input
                                                                        key={`ed-i-${pi}`}
                                                                        type="number"
                                                                        value={curVal}
                                                                        onChange={(e) =>
                                                                          handleInlineValueChange(
                                                                            ci,
                                                                            e.target.value,
                                                                          )
                                                                        }
                                                                        onClick={(e) =>
                                                                          e.stopPropagation()
                                                                        }
                                                                        className={`w-16 ${inputCls}`}
                                                                      />
                                                                    );
                                                                  },
                                                                );
                                                              })()}
                                                            </div>
                                                          )}

                                                          {isFocused &&
                                                            isOptionSelected &&
                                                            parseError && (
                                                              <div className="mt-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] text-rose-700">
                                                                {parseError}
                                                              </div>
                                                            )}
                                                        </div>
                                                      </div>
                                                    </React.Fragment>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      {/* ── 다음 단계 / 완료 버튼 ── */}
                                      {/* 생성 모드: 다음 단계 / 전략 완료 */}
                                      {!isEditMode && isSectionSatisfied && hasNextSection && (
                                        <button
                                          type="button"
                                          onClick={goToNextSection}
                                          data-tutorial-id={
                                            selectedDataId === block.id
                                              ? `strategy-section-next-${section}`
                                              : undefined
                                          }
                                          className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1.5 text-[11px] font-semibold text-zinc-700 transition hover:bg-zinc-100"
                                        >
                                          다음 단계 <ChevronRight className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                      {!isEditMode && isSectionSatisfied && !hasNextSection && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setCompletionFlowDataId(block.id);
                                            setBuyPriorityOpenDataId(block.id);
                                            setInfoOpenDataId(null);
                                            setScopeOpenDataId(null);
                                            setFocusedSection(null);
                                          }}
                                          data-tutorial-id={
                                            selectedDataId === block.id
                                              ? `strategy-section-next-${section}`
                                              : undefined
                                          }
                                          disabled={!canCompleteStrategy}
                                          className={`mt-1 flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${canCompleteStrategy ? 'border-[#d99176]/30 bg-[#FAF8F5] text-[#d99176] hover:bg-[#F0EAE0]' : 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400'}`}
                                        >
                                          다음
                                        </button>
                                      )}
                                      {/* 편집 모드: 섹션 닫기 (저장) */}
                                      {isEditMode && isSectionSatisfied && isFocused && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setFocusedSection(null);
                                            onReopenEditMode(block.id);
                                          }}
                                          className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-[#d99176]/30 bg-[#FAF8F5] px-2 py-1.5 text-[11px] font-semibold text-[#d99176] transition hover:bg-[#F0EAE0]"
                                        >
                                          저장
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="relative z-10 flex flex-1 flex-col gap-1 px-2 py-1.5">
                                  {rules.filter(
                                    (rule) =>
                                      !rule.expression.includes('관리종목') &&
                                      !rule.expression.includes('거래정지') &&
                                      !rule.expression.includes('관심종목'),
                                  ).length === 0 ? (
                                    <div className="rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-2 py-2 text-[11px] text-zinc-500">
                                      아직 선택된 필터가 없습니다.
                                    </div>
                                  ) : (
                                    rules
                                      .filter(
                                        (rule) =>
                                          !rule.expression.includes('관리종목') &&
                                          !rule.expression.includes('거래정지') &&
                                          !rule.expression.includes('관심종목'),
                                      )
                                      .map((rule, lineIdx) => {
                                        const line = rule.expression;
                                        const matchedOption = findOptionForRule(rule, options);
                                        const isLockedRule = matchedOption?.locked ?? false;
                                        const nodeKey = getNodeKey(block.id, section, lineIdx);
                                        return (
                                          <div
                                            key={`${nodeKey}:${line}`}
                                            data-node-section={section}
                                            data-node-key={nodeKey}
                                            className="touch-none"
                                          >
                                            <div className="relative">
                                              <StrategyNodeCard
                                                section={section}
                                                line={line}
                                                editable={false}
                                                isActive={false}
                                                isSectionHighlighted={isCurrentSection}
                                                onActivate={() => {
                                                  const activated = activateSection(section);
                                                  if (!activated) return;
                                                  openTemplatePicker(rule);
                                                }}
                                              />
                                              {!isLockedRule && rule.templateCode && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    onRemoveTemplateLine(
                                                      block.id,
                                                      section,
                                                      rule.templateCode as string,
                                                    );
                                                  }}
                                                  className="absolute top-2 right-2 rounded border border-rose-200 bg-rose-50 p-1 text-rose-600 hover:bg-rose-100"
                                                  title="전략 취소"
                                                  aria-label="전략 취소"
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          {idx < sections.length - 1 && (
                            <div className="flex w-6 flex-shrink-0 items-center justify-center self-stretch pt-12 opacity-40">
                              <ChevronRight
                                size={16}
                                className={`transition-colors ${focusedSection ? 'text-[#D4C9B8]/30' : 'text-[#A09888]'}`}
                              />
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {rowCount === 0 && !isSidebarOpen && (
                    <div className="mt-2 rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-500">
                      각 섹션에서 필터를 1개씩 선택해 전략을 구성해 주세요.
                    </div>
                  )}
                </div>
              </div>

              {canEditInBoard && infoOpenDataId === block.id && (
                <div
                  className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-900/40 px-4"
                  onClick={() => {
                    setInfoOpenDataId(null);
                    setCompletionFlowDataId(null);
                  }}
                >
                  <div
                    className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="text-sm font-semibold text-zinc-900">정보 수정</div>
                      <button
                        type="button"
                        onClick={() => {
                          setInfoOpenDataId(null);
                          setCompletionFlowDataId(null);
                        }}
                        className="rounded border border-zinc-200 bg-white p-1 text-zinc-500 hover:bg-zinc-50"
                        aria-label="닫기"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="grid gap-2">
                      <input
                        value={block.strategyName}
                        onChange={(e) => updateStrategyName(block.id, e.target.value)}
                        onFocus={() => setSelectedDataId(block.id)}
                        className="h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                        placeholder="전략 이름"
                      />
                      <input
                        value={block.summary}
                        onChange={(e) => updateDataSummary(block.id, e.target.value)}
                        onFocus={() => setSelectedDataId(block.id)}
                        className="h-9 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-400"
                        placeholder="기본 정보 요약"
                      />
                    </div>
                  </div>
                </div>
              )}

              {canEditInBoard && scopeOpenDataId === block.id && (
                <div
                  className="fixed inset-0 z-[108] flex items-center justify-center bg-zinc-900/40 px-4"
                  onClick={() => {
                    setScopeOpenDataId(null);
                    setCompletionFlowDataId(null);
                  }}
                >
                  <div
                    className="flex max-h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl"
                    data-tutorial-id="strategy-scope-modal"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
                      <div>
                        <div className="text-base font-semibold text-zinc-900">종목/업종 선택</div>
                        <div className="text-xs text-zinc-500">
                          유니버스와 업종 범위를 설정합니다.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setScopeOpenDataId(null);
                          setCompletionFlowDataId(null);
                        }}
                        className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:bg-zinc-50"
                        aria-label="닫기"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                      <StrategyScopeEditor
                        block={block}
                        onChangeScope={(scope) => {
                          updateDataScope(block.id, scope);
                        }}
                      />
                    </div>
                    {isCompletionFlowActive && (
                      <div className="flex items-center justify-end gap-2 border-t border-zinc-200 px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setScopeOpenDataId(null);
                            setCompletionFlowDataId(null);
                          }}
                          className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          취소
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setJustCompletedId(block.id);
                            setTimeout(() => setJustCompletedId(null), 1000);
                            onCompleteStrategy(block.id);
                            setScopeOpenDataId(null);
                            setCompletionFlowDataId(null);
                          }}
                          data-tutorial-id="strategy-scope-complete"
                          className="rounded-md border border-[var(--color-oatmeal-brown)]/40 bg-[var(--color-oatmeal-brown)] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#6b5f42]"
                        >
                          완료
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {canEditInBoard && buyPriorityOpenDataId === block.id && (
                <StrategyBuyPriorityModal
                  isOpen
                  options={buyPriorityOptions}
                  initialConfig={block.buyPriority}
                  submitLabel={isCompletionFlowActive ? '다음' : '저장'}
                  onClose={() => {
                    setBuyPriorityOpenDataId(null);
                    setCompletionFlowDataId(null);
                  }}
                  onSave={(buyPriority) => {
                    updateDataBuyPriority(block.id, buyPriority);
                    setBuyPriorityOpenDataId(null);
                    if (isCompletionFlowActive) {
                      setScopeOpenDataId(block.id);
                      return;
                    }
                    setCompletionFlowDataId(null);
                  }}
                />
              )}
            </div>
          );
        })}

        {visibleBlocks.length === 0 && (
          <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-5 py-6 text-sm text-zinc-500">
            오른쪽 `전략 생성`으로 전략을 추가해 주세요.
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteConfirmDataId !== null}
        title="전략 삭제"
        message="정말로 이 전략을 삭제하시겠습니까?"
        confirmText="삭제"
        cancelText="취소"
        onConfirm={() => {
          if (deleteConfirmDataId) {
            onDeleteStrategy?.(deleteConfirmDataId);
          }
          setDeleteConfirmDataId(null);
        }}
        onCancel={() => setDeleteConfirmDataId(null)}
      />
    </div>
  );
}
