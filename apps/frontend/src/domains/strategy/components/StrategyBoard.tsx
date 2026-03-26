import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Info,
  Trash2,
  Globe,
  Target,
  Shield,
  Flag,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  emptyStrategy,
  getNodeKey,
  sectionCardTone,
  sectionMeta,
  sections,
  formatBuyPrioritySummary,
  formatKoreanLine,
  getBadge,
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

const extractTemplateNumbers = (line: string, option: FilterTemplateOption): string[] => {
  return parseTemplateNumbersStrict(line, option).numbers;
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
  const formatted = numbers.map(formatDisplayNumber);
  const numberPart = (index: number): ReadableLinePart => ({
    kind: 'number',
    value: formatted[index] ?? '',
  });
  const textPart = (value: string): ReadableLinePart => ({ kind: 'text', value });

  switch (option.id) {
    case 'entry-median-trade-value-min':
      return [numberPart(0), textPart('일 중앙값 거래대금 이상 '), numberPart(1)];
    case 'entry-recent-min-trade-value':
      return [textPart('최근 '), numberPart(0), textPart('일 최소 거래대금 이상 '), numberPart(1)];
    case 'entry-listed-days-min':
      return [textPart('상장 후 '), numberPart(0), textPart('거래일 이상')];
    case 'entry-min-price':
      return [textPart('종가 '), numberPart(0), textPart('원 이상')];
    case 'ranking-price-over-ma':
      return [textPart('종가가 MA'), numberPart(0), textPart(' 위')];
    case 'ranking-ma-bullish':
      return [textPart('MA'), numberPart(0), textPart(' > MA'), numberPart(1)];
    case 'ranking-momentum-score-min':
      return [textPart('모멘텀 점수 '), numberPart(0), textPart(' 이상')];
    case 'ranking-new-high-proximity':
      return [numberPart(0), textPart('일 신고가 근접도 '), numberPart(1), textPart(' 이상')];
    case 'ranking-breakout-confirmation':
      return [numberPart(0), textPart('일 신고가 돌파')];
    case 'ranking-relative-trade-value':
      return [numberPart(0), textPart('일 상대 거래대금 '), numberPart(1), textPart(' 이상')];
    case 'risk-market-breadth-ma60':
      return [textPart('유니버스 MA60 상회 비율 '), numberPart(0), textPart(' 이상')];
    case 'risk-market-breadth-ma20':
      return [textPart('유니버스 MA20 상회 비율 '), numberPart(0), textPart(' 이상')];
    case 'risk-newhigh-newlow-ratio':
      return [
        numberPart(0),
        textPart('일 신고가/신고저가 비율 '),
        numberPart(1),
        textPart(' 이상'),
      ];
    case 'risk-sector-breadth':
      return [
        textPart('업종 MA'),
        numberPart(0),
        textPart(' 상회 비율 '),
        numberPart(1),
        textPart(' 이상'),
      ];
    case 'risk-sector-strength':
      return [
        textPart('업종 평균 '),
        numberPart(0),
        textPart('일 수익률 '),
        numberPart(1),
        textPart(' 이상'),
      ];
    case 'execution-risk-per-trade':
      return [textPart('1회 리스크 비중 '), numberPart(0)];
    case 'execution-max-weight':
      return [textPart('최대 보유 비중 '), numberPart(0)];
    case 'execution-max-daily-buys':
      return [textPart('리밸런싱 회차당 신규 진입 최대 '), numberPart(0), textPart('종목')];
    case 'execution-position-vs-liquidity':
      return [
        textPart('포지션 가치 / '),
        numberPart(0),
        textPart('일 평균 거래대금 '),
        numberPart(1),
        textPart(' 이하'),
      ];
    case 'execution-sector-max-holdings':
      return [textPart('업종당 최대 보유 '), numberPart(0), textPart('종목')];
    case 'exit-atr-stop':
      return [textPart('손절폭 '), numberPart(0), textPart(' x ATR'), numberPart(1)];
    case 'exit-trend-break':
      return [
        textPart('종가 < MA'),
        numberPart(0),
        textPart(' ('),
        numberPart(1),
        textPart('일 연속)'),
      ];
    case 'exit-max-hold-days':
      return [textPart('최대 보유일 '), numberPart(0), textPart('일')];
    case 'exit-breakout-failure':
      return [textPart('진입 후 '), numberPart(0), textPart('일 내 종가가 진입가 아래면 청산')];
    case 'exit-no-progress':
      return [
        textPart('진입 후 '),
        numberPart(0),
        textPart('일 내 종가가 진입가를 넘지 못하면 청산'),
      ];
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
  if (value.includes('.')) return value;
  return Number(value).toLocaleString();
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
  const blockContainerRefMap = useRef<Record<string, HTMLDivElement | null>>({});
  const visibleBlockIdsKey = visibleBlocks.map((item) => item.id).join('|');
  const isAllBlocksCompletedCompact =
    visibleBlocks.length > 0 &&
    visibleBlocks.every((block) => block.isCompleted && block.mode === 'preset');
  void _canvasZoom;

  useEffect(() => {
    if (!selectedDataId) return;
    const target = blockContainerRefMap.current[selectedDataId];
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selectedDataId, visibleBlockIdsKey]);

  return (
    <div
      data-tutorial-id="strategy-board-root"
      className={`hide-scrollbar min-w-0 overflow-x-hidden ${isAllBlocksCompletedCompact ? 'overflow-visible' : 'h-full overflow-y-auto'}`}
    >
      <div className="space-y-4">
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

          // 완료된 전략 → 미니 카드 (Pipeline UI)
          if (isCompact) {
            return (
              <div
                key={block.id}
                ref={(el) => {
                  blockContainerRefMap.current[block.id] = el;
                }}
                className={`group relative rounded-xl border p-3 shadow-sm transition ${isOtherEditing ? 'pointer-events-none border-zinc-200 bg-zinc-100 opacity-40' : isStrategyLocked ? 'cursor-not-allowed border-zinc-200 bg-zinc-100' : 'cursor-pointer border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-md'}`}
                onClick={() => {
                  if (!isOtherEditing && !isStrategyLocked) {
                    onEnterEditMode(block.id);
                  }
                }}
              >
                {isStrategyLocked && (
                  <div className="pointer-events-none absolute top-full left-1/2 z-[70] mt-2 w-max -translate-x-1/2 translate-y-1 rounded-xl bg-[var(--color-oatmeal-brown)] px-3 py-1.5 text-[11px] font-bold text-white opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    실행중인 전략은 변경할 수 없습니다.
                    <div className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[var(--color-oatmeal-brown)]" />
                  </div>
                )}
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div>
                      <div className="text-[13px] font-semibold text-zinc-900">
                        {block.strategyName}
                      </div>
                      {lockLabel && (
                        <div className="mt-0.5 text-[10px] font-semibold text-rose-600">
                          {lockLabel}
                        </div>
                      )}
                      <div className="mt-0.5 text-[10px] text-zinc-400">
                        우선순위: {formatBuyPrioritySummary(block.buyPriority, buyPriorityOptions)}
                      </div>
                    </div>
                  </div>
                  <button type="button" className="text-[10px] text-zinc-500 hover:text-zinc-700">
                    상세 보기
                  </button>
                </div>

                <div className="hide-scrollbar flex items-stretch gap-1.5 overflow-x-auto pb-1 text-[11px]">
                  {sections.map((s, idx) => {
                    const rules = rowStrategy[s];
                    const lines = rules
                      .map((rule) => rule.expression)
                      .filter(
                        (line) =>
                          !line.includes('관리종목') &&
                          !line.includes('거래정지') &&
                          !line.includes('관심종목'),
                      );
                    if (lines.length === 0) return null;
                    const tone = sectionCardTone[s];
                    const options = filterTemplateOptionsBySection[s] ?? [];

                    const summaries = lines.map((line) => formatKoreanLine(line, options));

                    const SectionIcon = {
                      universe: Globe,
                      entry: Target,
                      regime: TrendingUp,
                      sizing: Shield,
                      exit: Flag,
                    }[s];

                    return (
                      <React.Fragment key={`${block.id}-pipe-${s}`}>
                        {idx > 0 && (
                          <span className="flex-shrink-0 self-center font-bold text-zinc-300">
                            →
                          </span>
                        )}
                        <div className="flex min-h-[132px] w-[210px] flex-shrink-0 flex-col gap-1 self-stretch rounded border border-zinc-200 bg-zinc-50 px-2 py-1.5">
                          <div
                            className={`flex items-center gap-1 text-[9.5px] font-bold tracking-tight ${tone.head}`}
                          >
                            <SectionIcon className="h-3 w-3" />
                            {sectionMeta[s].label}
                          </div>
                          <div className="flex flex-1 flex-col gap-1">
                            {summaries.map((summary, summaryIndex) => (
                              <div
                                key={`${block.id}-pipe-${s}-${summaryIndex}`}
                                className="rounded border border-zinc-200 bg-white px-1.5 py-1 text-[10px] leading-snug font-medium break-words whitespace-normal text-zinc-700"
                              >
                                {summary}
                              </div>
                            ))}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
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
                className={`w-full min-w-0 rounded-xl border ${isCompact ? 'p-2.5' : 'p-3'} ${selectedDataId === block.id ? 'border-[var(--color-oatmeal-brown)]/40 bg-white ring-1 ring-[var(--color-oatmeal-brown)]/20' : 'border-zinc-200 bg-white'}`}
                onClick={() => setSelectedDataId(block.id)}
              >
                {isStrategyLocked && (
                  <div className="pointer-events-none absolute top-full left-1/2 z-[70] mt-2 w-max -translate-x-1/2 translate-y-1 rounded-xl bg-[var(--color-oatmeal-brown)] px-3 py-1.5 text-[11px] font-bold text-white opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    실행중인 전략은 변경할 수 없습니다.
                    <div className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[var(--color-oatmeal-brown)]" />
                  </div>
                )}
                <div className={isCompact ? 'mb-2' : 'mb-3'}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {canEditInBoard ? (
                        <input
                          type="text"
                          value={block.strategyName}
                          onChange={(e) => updateStrategyName(block.id, e.target.value)}
                          className="w-[240px] border-b border-transparent bg-transparent text-base font-semibold text-zinc-900 transition-colors outline-none placeholder:text-zinc-400 hover:border-zinc-300 focus:border-[var(--color-oatmeal-brown)]"
                          placeholder="전략 이름"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <div
                          className={`${isCompact ? 'text-sm' : 'text-base'} font-semibold text-zinc-900`}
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
                        </>
                      )}

                      {hasCompletedOnce && canEditInBoard && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm('정말로 이 전략을 삭제하시겠습니까?'))
                              onDeleteStrategy?.(block.id);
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
                            onCompleteStrategy(block.id);
                          }}
                          className="rounded-md border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-900 hover:bg-white"
                        >
                          완료
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 text-[11px] text-zinc-400">
                    우선순위:{' '}
                    <span className="font-medium text-zinc-700">
                      {formatBuyPrioritySummary(block.buyPriority, buyPriorityOptions)}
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
                  className={`rounded-lg border border-zinc-200 bg-zinc-50/80 p-2 ${isCompact ? 'overflow-hidden' : 'overflow-visible'}`}
                >
                  <div
                    className="grid w-full grid-cols-1 gap-2 xl:grid-cols-5"
                    data-tutorial-id={selectedDataId === block.id ? 'strategy-section-grid' : undefined}
                  >
                    {sections.map((section) => {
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
                      const isCollapsedSection =
                        isCompact ||
                        (isSingleSectionEdit && section !== lockedEditSection) ||
                        isPastSection ||
                        isNonActiveEditSection ||
                        isNonActiveRevisitSection;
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
                        setActiveSection(next);
                        scrollNextSectionToBottom();
                      };

                      const saveCurrentSection = (options?: {
                        returnToLatestUnlocked?: boolean;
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
                        if (options?.returnToLatestUnlocked && maxUnlockedSectionIndex >= 0) {
                          const latestUnlocked = sections[maxUnlockedSectionIndex];
                          setActiveSection(latestUnlocked);
                        }
                      };

                      if (isCollapsedSection) {
                        return (
                          <StrategyCompactSectionCard
                            key={`${block.id}:${section}:summary`}
                            section={section}
                            lines={lines}
                            options={options}
                            selectedCount={rules.length}
                            minSelectable={minFilters}
                            maxSelectable={maxFilters}
                            isActive={isCurrentSection}
                            onActivate={() => {
                              const activated = activateSection(section);
                              if (!activated) return;
                              openTemplatePicker();
                            }}
                          />
                        );
                      }

                      return (
                        <div
                          key={`${block.id}:${section}`}
                          data-tutorial-id={
                            selectedDataId === block.id ? `strategy-section-${section}` : undefined
                          }
                          className="touch-none"
                          style={{ opacity: isFutureSection ? 0.62 : 0.98 }}
                        >
                          <div
                            className={`relative flex h-full min-h-[210px] flex-col overflow-hidden rounded-xl border ${tone.shell} ${isCurrentSection ? 'ring-1 ring-white/35' : ''}`}
                          >
                            <div className={`absolute inset-0 ${tone.body}`} />
                            <div
                              className={`relative flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold tracking-wider ${tone.head}`}
                            >
                              <div className="flex items-center gap-1.5">
                                {(() => {
                                  const SectionIconExpanded = {
                                    universe: Globe,
                                    entry: Target,
                                    regime: TrendingUp,
                                    sizing: Shield,
                                    exit: Flag,
                                  }[section];
                                  return <SectionIconExpanded className="h-3.5 w-3.5" />;
                                })()}
                                <span>{sectionMeta[section].code}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-normal">
                                <span
                                  className={`rounded-full px-2 py-0.5 ${isSectionFull ? 'bg-white/30 text-white' : 'bg-white/20 text-white/90'}`}
                                >
                                  {rules.length}개
                                </span>
                                <span className="text-white/50">·</span>
                                <span className="text-white/70">
                                  {minFilters}~{Number.isFinite(maxFilters) ? maxFilters : '∞'}
                                </span>
                              </div>
                            </div>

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
                                ) : (
                                  <div className="space-y-1.5">
                                    {/* ── 선택 가능한 옵션 목록 (항상 표시) ── */}
                                    <div className="text-[9px] font-semibold tracking-wider text-zinc-400 uppercase">
                                      필터 선택
                                    </div>
                                    <div className="space-y-2">
                                      {optionGroups.map((group) => {
                                        const shouldShowGroupShell = group.kind !== 'optional';
                                        const groupBadgeClass =
                                          group.kind === 'required'
                                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                                            : group.kind === 'exclusive'
                                              ? 'border-sky-200 bg-sky-50 text-sky-700'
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
                                            className={
                                              shouldShowGroupShell
                                                ? 'rounded-lg border border-zinc-200 bg-zinc-50/80 p-2'
                                                : ''
                                            }
                                          >
                                            {shouldShowGroupShell && (
                                              <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                  <div className="text-[9px] leading-snug text-zinc-400">
                                                    {group.description}
                                                  </div>
                                                </div>
                                                <span
                                                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-semibold ${groupBadgeClass}`}
                                                >
                                                  {groupBadgeLabel}
                                                </span>
                                              </div>
                                            )}
                                            <div
                                              className={`${shouldShowGroupShell ? 'mt-2' : ''}space-y-1.5`}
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
                                                const canAdjust =
                                                  option.parameterCount > 0 &&
                                                  (option.isAdjustable ?? true) &&
                                                  !parseError;
                                                const activeDraft =
                                                  templateDraftBySection[pickerKey];
                                                const isEditing =
                                                  isAdvancedOpen &&
                                                  activeDraft?.templateId === option.id;
                                                const showOptionStateBadge = isRequiredOption;
                                                const optionStateLabel = '필수';
                                                const optionStateClass =
                                                  'border-amber-200 bg-amber-50 text-amber-700';
                                                const readableParts = toReadableLineParts(
                                                  option,
                                                  displayedExpression,
                                                );
                                                return (
                                                  <div
                                                    key={`${section}-${group.id}-${option.id}`}
                                                    onClick={() => {
                                                      if (
                                                        !isOptionSelected &&
                                                        !isDisabledByLimit &&
                                                        !isBlockedByDependency
                                                      ) {
                                                        onApplyTemplateLine(
                                                          block.id,
                                                          section,
                                                          option,
                                                        );
                                                      }
                                                    }}
                                                    aria-disabled={isBlockedOption}
                                                    className={`w-full rounded-md border px-2.5 py-1.5 text-left transition ${isOptionSelected ? (isRequiredOption ? 'border-l-[3px] border-y-zinc-200 border-r-zinc-200 border-l-amber-400 bg-white shadow-sm' : 'border-l-[3px] border-y-zinc-200 border-r-zinc-200 border-l-emerald-400 bg-white shadow-sm') : isDisabledByLimit ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 opacity-50' : 'cursor-pointer border-zinc-200 bg-white hover:bg-zinc-50'}`}
                                                  >
                                                    <div className="flex items-center justify-between gap-1">
                                                      <div className="flex min-w-0 items-center gap-1">
                                                        <div className="min-w-0 truncate text-[11px] font-semibold text-zinc-800">
                                                          {option.summaryName}
                                                        </div>
                                                        {showOptionStateBadge && (
                                                          <span
                                                            className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-semibold ${optionStateClass}`}
                                                          >
                                                            {optionStateLabel}
                                                          </span>
                                                        )}
                                                      </div>
                                                      <div className="flex items-center gap-1">
                                                        {isOptionSelected && !isRequiredOption && (
                                                          <button
                                                            type="button"
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              onRemoveTemplateLine(
                                                                block.id,
                                                                section,
                                                                option.id,
                                                              );
                                                              setOpenAdvancedEditorBySection(
                                                                (prev) => ({
                                                                  ...prev,
                                                                  [pickerKey]: false,
                                                                }),
                                                              );
                                                              setTemplateDraftBySection((prev) => {
                                                                const next = { ...prev };
                                                                delete next[pickerKey];
                                                                return next;
                                                              });
                                                            }}
                                                            className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600 hover:bg-rose-100"
                                                          >
                                                            취소
                                                          </button>
                                                        )}
                                                        <Tooltip
                                                          content={
                                                            <div className="max-w-[230px] space-y-1.5 text-[11px] leading-snug whitespace-normal">
                                                              <div className="text-zinc-700">
                                                                {option.detailDescription}
                                                              </div>
                                                              {option.effectDescription && (
                                                                <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 font-medium text-emerald-700">
                                                                  기대효과: {option.effectDescription}
                                                                </div>
                                                              )}
                                                            </div>
                                                          }
                                                          position="top"
                                                          theme="light"
                                                          openOnClick
                                                        >
                                                          <button
                                                            type="button"
                                                            disabled={isBlockedOption}
                                                            aria-label={`${option.summaryName} 상세 설명`}
                                                            className="rounded border border-zinc-200/80 bg-white p-0.5 text-zinc-400 hover:border-zinc-300 hover:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-35"
                                                          >
                                                            <Info className="h-2.5 w-2.5" />
                                                          </button>
                                                        </Tooltip>
                                                      </div>
                                                    </div>
                                                    <div className="mt-0.5 text-[9px] font-medium text-zinc-400">
                                                      [{option.kind}] {option.filterName}
                                                    </div>
                                                    {section === 'exit' &&
                                                      option.id === 'exit-breakout-failure' &&
                                                      !hasBreakoutEntrySelected &&
                                                      !isOptionSelected && (
                                                        <div className="mt-1 rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[10px] font-medium text-sky-700">
                                                          진입조건에서 `신고가 돌파`를 선택하면
                                                          사용할 수 있습니다.
                                                        </div>
                                                      )}
                                                    <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] text-zinc-600">
                                                      {readableParts.map((part, partIndex) => {
                                                        if (part.kind === 'text') {
                                                          return (
                                                            <span
                                                              key={`${section}-${group.id}-${option.id}-text-${partIndex}`}
                                                              className="whitespace-pre-wrap"
                                                            >
                                                              {part.value}
                                                            </span>
                                                          );
                                                        }
                                                        return (
                                                          <button
                                                            key={`${section}-${group.id}-${option.id}-param-${partIndex}`}
                                                            type="button"
                                                            disabled={
                                                              isBlockedOption || Boolean(parseError)
                                                            }
                                                            onClick={(e) => {
                                                              if (isBlockedOption) return;
                                                              if (parseError) {
                                                                window.alert(
                                                                  `[${option.summaryName}] 필터 표현식 오류: ${parseError}\n현재 값: ${displayedExpression}`,
                                                                );
                                                                return;
                                                              }
                                                              e.stopPropagation();
                                                              const draftExpression =
                                                                selectedRule?.expression ??
                                                                option.line;
                                                              const parsed =
                                                                parseTemplateNumbersStrict(
                                                                  draftExpression,
                                                                  option,
                                                                );
                                                              if (parsed.error) {
                                                                window.alert(
                                                                  `[${option.summaryName}] 필터 표현식 오류: ${parsed.error}\n현재 값: ${draftExpression}`,
                                                                );
                                                                return;
                                                              }
                                                              const draftNumbers = parsed.numbers;
                                                              const partsUntilCurrent =
                                                                readableParts.slice(
                                                                  0,
                                                                  partIndex + 1,
                                                                );
                                                              const activeNumberIndex =
                                                                partsUntilCurrent.filter(
                                                                  (value) =>
                                                                    value.kind === 'number',
                                                                ).length - 1;
                                                              setOpenAdvancedEditorBySection(
                                                                (prev) => ({
                                                                  ...prev,
                                                                  [pickerKey]: true,
                                                                }),
                                                              );
                                                              setTemplateDraftBySection((prev) => ({
                                                                ...prev,
                                                                [pickerKey]: {
                                                                  templateId: option.id,
                                                                  optionLine: draftExpression,
                                                                  numbers: draftNumbers,
                                                                  activeNumberIndex,
                                                                },
                                                              }));
                                                            }}
                                                            className={`rounded border px-2 py-0.5 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-40 ${isEditing && activeDraft?.activeNumberIndex === readableParts.slice(0, partIndex + 1).filter((value) => value.kind === 'number').length - 1 ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-zinc-300 bg-zinc-50 text-zinc-900 hover:bg-zinc-100'}`}
                                                          >
                                                            {part.value}
                                                          </button>
                                                        );
                                                      })}
                                                    </div>
                                                    {isOptionSelected && parseError && (
                                                      <div className="mt-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700">
                                                        필터 표현식 오류: {parseError}
                                                      </div>
                                                    )}
                                                    {/* 인라인 파라미터 프리셋 선택 */}
                                                    {canAdjust &&
                                                      isEditing &&
                                                      activeDraft &&
                                                      activeDraft.activeNumberIndex !== null && (
                                                        <div
                                                          className="mt-1.5 rounded border border-zinc-200 bg-zinc-50 px-2 py-1.5"
                                                          onClick={(e) => e.stopPropagation()}
                                                        >
                                                          <div className="mb-1.5 text-[9px] font-medium text-zinc-400">
                                                            바꿀 값을 선택하세요
                                                          </div>
                                                          <div className="flex flex-wrap gap-1">
                                                            {(
                                                              option.presets?.[
                                                                activeDraft.activeNumberIndex
                                                              ] ?? []
                                                            ).map((preset) => (
                                                              <button
                                                                key={`${pickerKey}-preset-${activeDraft.activeNumberIndex}-${preset}`}
                                                                type="button"
                                                                onClick={() => {
                                                                  const nextNumbers = [
                                                                    ...activeDraft.numbers,
                                                                  ];
                                                                  nextNumbers[
                                                                    activeDraft.activeNumberIndex as number
                                                                  ] = preset;
                                                                  const replacedLine =
                                                                    replaceTemplateNumbers(
                                                                      activeDraft.optionLine,
                                                                      option,
                                                                      nextNumbers,
                                                                    ).trim();
                                                                  if (!replacedLine) return;
                                                                  if (isOptionSelected) {
                                                                    onReplaceTemplateLine(
                                                                      block.id,
                                                                      section,
                                                                      option.id,
                                                                      replacedLine,
                                                                    );
                                                                  } else {
                                                                    onApplyTemplateLine(
                                                                      block.id,
                                                                      section,
                                                                      {
                                                                        ...option,
                                                                        line: replacedLine,
                                                                      },
                                                                    );
                                                                  }
                                                                  setOpenAdvancedEditorBySection(
                                                                    (prev) => ({
                                                                      ...prev,
                                                                      [pickerKey]: false,
                                                                    }),
                                                                  );
                                                                  setTemplateDraftBySection(
                                                                    (prev) => {
                                                                      const next = { ...prev };
                                                                      delete next[pickerKey];
                                                                      return next;
                                                                    },
                                                                  );
                                                                }}
                                                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition ${(activeDraft.numbers[activeDraft.activeNumberIndex as number] ?? '') === preset ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'}`}
                                                              >
                                                                {Number(preset).toLocaleString()}
                                                              </button>
                                                            ))}
                                                            <button
                                                              type="button"
                                                              onClick={() => {
                                                                setOpenAdvancedEditorBySection(
                                                                  (prev) => ({
                                                                    ...prev,
                                                                    [pickerKey]: false,
                                                                  }),
                                                                );
                                                                setTemplateDraftBySection(
                                                                  (prev) => {
                                                                    const next = { ...prev };
                                                                    delete next[pickerKey];
                                                                    return next;
                                                                  },
                                                                );
                                                              }}
                                                              className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-600 hover:bg-zinc-50"
                                                            >
                                                              닫기
                                                            </button>
                                                          </div>
                                                        </div>
                                                      )}
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>

                                    {/* ── 다음 단계 / 완료 버튼 ── */}
                                    {/* 생성 모드: 다음 단계 / 전략 완료 */}
                                    {!isEditMode &&
                                      isSectionSatisfied &&
                                      isRevisitingInCreateMode && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            saveCurrentSection({ returnToLatestUnlocked: true })
                                          }
                                          className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                        >
                                          저장
                                        </button>
                                      )}
                                    {!isEditMode &&
                                      isSectionSatisfied &&
                                      hasNextSection &&
                                      !isRevisitingInCreateMode && (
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
                                        }}
                                        data-tutorial-id={
                                          selectedDataId === block.id
                                            ? `strategy-section-next-${section}`
                                            : undefined
                                        }
                                        disabled={!canCompleteStrategy}
                                        className={`mt-1 flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${canCompleteStrategy ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400'}`}
                                      >
                                        다음
                                      </button>
                                    )}
                                    {/* 편집 모드: 섹션 닫기 (저장) */}
                                    {isEditMode && isSectionSatisfied && (
                                      <button
                                        type="button"
                                        onClick={() => onReopenEditMode(block.id)}
                                        className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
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
    </div>
  );
}
