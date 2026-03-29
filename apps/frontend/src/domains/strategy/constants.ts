import {
  BuyPriorityCatalogJson,
  BuyPriorityTemplateJson,
  BuyPriorityTemplateOption,
  StrategyBuyPriorityConfig,
  DataOption,
  FilterSectionPolicyJson,
  FilterTemplateJson,
  FilterTemplateOption,
  Section,
  SectionCardTone,
  SectionMeta,
  StrategyMap,
} from './types';

export const DEFAULT_BUY_PRIORITY_DIRECTION = 'DESC' as const;

export const createEmptyBuyPriorityConfig = (): StrategyBuyPriorityConfig => ({
  primaryCode: null,
  primaryDirection: DEFAULT_BUY_PRIORITY_DIRECTION,
  secondaryCode: null,
  secondaryDirection: DEFAULT_BUY_PRIORITY_DIRECTION,
});

export const toBuyPriorityTemplateOption = (
  item: BuyPriorityTemplateJson,
): BuyPriorityTemplateOption => ({
  id: item.id,
  summaryName: item.summaryName,
  detailDescription: item.detailDescription,
  metricSource: item.metricSource,
  defaultDirection: item.defaultDirection,
  defaultPrimary: item.defaultPrimary,
  defaultSecondary: item.defaultSecondary,
  supportedDirections: item.supportedDirections ?? ['DESC', 'ASC'],
});

export const getDefaultBuyPriorityConfig = (
  options: BuyPriorityTemplateOption[],
): StrategyBuyPriorityConfig => {
  const primary = options.find((option) => option.defaultPrimary) ?? options[0];
  const secondary =
    options.find((option) => option.defaultSecondary) ??
    options.find((option) => option.id !== primary?.id);
  return {
    primaryCode: primary?.id ?? null,
    primaryDirection: primary?.defaultDirection ?? DEFAULT_BUY_PRIORITY_DIRECTION,
    secondaryCode: secondary?.id ?? null,
    secondaryDirection: secondary?.defaultDirection ?? DEFAULT_BUY_PRIORITY_DIRECTION,
  };
};

export const normalizeBuyPriorityConfig = (
  value: Partial<StrategyBuyPriorityConfig> | null | undefined,
  options: BuyPriorityTemplateOption[],
): StrategyBuyPriorityConfig => {
  const defaults = getDefaultBuyPriorityConfig(options);
  const validIds = new Set(options.map((option) => option.id));
  const primaryCode =
    value?.primaryCode && validIds.has(value.primaryCode)
      ? value.primaryCode
      : defaults.primaryCode;
  const secondaryCode =
    value && 'secondaryCode' in value
      ? value.secondaryCode &&
        validIds.has(value.secondaryCode) &&
        value.secondaryCode !== primaryCode
        ? value.secondaryCode
        : null
      : defaults.secondaryCode !== primaryCode
        ? defaults.secondaryCode
        : null;

  return {
    primaryCode,
    primaryDirection: value?.primaryDirection ?? defaults.primaryDirection,
    secondaryCode,
    secondaryDirection: value?.secondaryDirection ?? defaults.secondaryDirection,
  };
};

export const formatBuyPrioritySummary = (
  config: StrategyBuyPriorityConfig,
  options: BuyPriorityTemplateOption[],
): string => {
  const findLabel = (code: string | null) =>
    options.find((option) => option.id === code)?.summaryName;
  const toDirectionLabel = (direction: 'DESC' | 'ASC') =>
    direction === 'DESC' ? '높은 순' : '낮은 순';
  const primaryLabel = findLabel(config.primaryCode);
  if (!primaryLabel) return '우선순위 미설정';
  const primary = `${primaryLabel} ${toDirectionLabel(config.primaryDirection)}`;
  const secondaryLabel = findLabel(config.secondaryCode);
  if (!secondaryLabel) return primary;
  return `${primary} > ${secondaryLabel} ${toDirectionLabel(config.secondaryDirection)}`;
};

export const mapBuyPriorityTemplates = (
  catalog: BuyPriorityCatalogJson | null,
): BuyPriorityTemplateOption[] => (catalog?.templates ?? []).map(toBuyPriorityTemplateOption);

export const sectionMeta: Record<Section, SectionMeta> = {
  universe: { code: '투자 대상', label: '투자 대상', step: 1 },
  entry: { code: '매수 조건', label: '매수 조건', step: 2 },
  regime: { code: '시장 환경', label: '시장 환경', step: 3 },
  sizing: { code: '투자 비중', label: '투자 비중', step: 4 },
  exit: { code: '매도/손절 조건', label: '매도/손절 조건', step: 5 },
};

export const sections: Section[] = ['universe', 'entry', 'regime', 'sizing', 'exit'];

export const sectionMaxFilters: Record<Section, number> = {
  universe: 4,
  entry: 3,
  regime: 2,
  sizing: 5,
  exit: 3,
};

export const sectionCardTone: Record<Section, SectionCardTone> = {
  // Universe: 탁한 블루 (muted slate-blue)
  universe: {
    shell: 'border-[#9CAAB8]',
    head: 'bg-[#7A8FA3] text-white',
    body: 'bg-[#F0F2F5]',
    row: 'bg-[#E4E8ED]',
    value: 'text-[#4A5D6F]',
    title: '어떤 주식을 살까요?',
    keyLabel: '대상',
    dotColor: '#5C8DB6',
  },
  // Entry: 세이지 그린 (sage green)
  entry: {
    shell: 'border-[#A3B5A0]',
    head: 'bg-[#7D9478] text-white',
    body: 'bg-[#F0F4EF]',
    row: 'bg-[#E2EAE0]',
    value: 'text-[#4A5E47]',
    title: '언제 살까요?',
    keyLabel: '매수',
    dotColor: '#7D9478',
  },
  // Exit: 테라코타 (terracotta)
  exit: {
    shell: 'border-[#C4A08C]',
    head: 'bg-[#B07D66] text-white',
    body: 'bg-[#F6F0EC]',
    row: 'bg-[#ECE0D8]',
    value: 'text-[#7A5140]',
    title: '언제 팔까요?',
    keyLabel: '매도',
    dotColor: '#B07D66',
  },
  // Regime: 더스티 블루 (dusty blue)
  regime: {
    shell: 'border-[#9FB4C4]',
    head: 'bg-[#7A98AD] text-white',
    body: 'bg-[#EFF3F6]',
    row: 'bg-[#E1E9EF]',
    value: 'text-[#4B6678]',
    title: '시장 흐름은 어떨 때 살까요?',
    keyLabel: '환경',
    dotColor: '#7A98AD',
  },
  // Sizing: 카멜/머스타드 (camel/mustard)
  sizing: {
    shell: 'border-[#C4AD82]',
    head: 'bg-[#A89060] text-white',
    body: 'bg-[#F6F2EA]',
    row: 'bg-[#EDE6D8]',
    value: 'text-[#6B5C3A]',
    title: '얼마나 살까요?',
    keyLabel: '비중',
    dotColor: '#A89060',
  },
};

export const dataOptions: DataOption[] = [
  { id: 'all-kospi', label: 'KOSPI 전체', summary: '유니버스 대상' },
  { id: 'all-kosdaq', label: 'KOSDAQ 전체', summary: '유니버스 대상' },
  { id: '005930', label: '삼성전자(005930)', summary: '단일 종목 대상' },
  { id: '035720', label: '카카오(035720)', summary: '단일 종목 대상' },
];

export const emptyStrategy = (): StrategyMap => ({
  universe: [],
  entry: [],
  exit: [],
  regime: [],
  sizing: [],
});

export const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const getNodeKey = (dataId: string, section: Section, idx: number) =>
  `${dataId}:${section}:${idx}`;

export const createEmptyFilterTemplateOptionsBySection = (): Record<
  Section,
  FilterTemplateOption[]
> => ({
  universe: [],
  entry: [],
  regime: [],
  sizing: [],
  exit: [],
});

export const createDefaultSectionPolicies = (): Record<Section, FilterSectionPolicyJson> => ({
  universe: { section: 'universe', selectionMode: 'choose', minSelectable: 2, maxSelectable: 4 },
  entry: { section: 'entry', selectionMode: 'choose', minSelectable: 1, maxSelectable: 3 },
  regime: { section: 'regime', selectionMode: 'choose', minSelectable: 0, maxSelectable: 2 },
  sizing: { section: 'sizing', selectionMode: 'required_all', minSelectable: 5, maxSelectable: 5 },
  exit: {
    section: 'exit',
    selectionMode: 'base_plus_optional',
    minSelectable: 2,
    maxSelectable: 3,
  },
});

export const toFilterTemplateOption = (item: FilterTemplateJson): FilterTemplateOption => ({
  id: item.id,
  section: item.section,
  kind: item.kind,
  filterName: item.filterName,
  summaryName: item.summaryName,
  detailDescription: item.detailDescription,
  effectDescription: item.effectDescription,
  parameterCount: item.parameterCount,
  title: item.summaryName,
  line: item.expression,
  description: item.detailDescription,
  isAdjustable: item.isAdjustable,
  locked: item.locked,
  defaultEnabled: item.defaultEnabled,
  exclusiveGroup: item.exclusiveGroup,
  displayGroupId: item.displayGroupId,
  displayGroupLabel: item.displayGroupLabel,
  displayGroupDescription: item.displayGroupDescription,
  presets: item.presets,
});

export const groupFilterTemplateOptionsBySection = (
  templates: FilterTemplateJson[],
): Record<Section, FilterTemplateOption[]> =>
  sections.reduce((acc, section) => {
    acc[section] = templates.filter((item) => item.section === section).map(toFilterTemplateOption);
    return acc;
  }, createEmptyFilterTemplateOptionsBySection());

export const groupSectionPoliciesBySection = (
  policies: FilterSectionPolicyJson[],
): Record<Section, FilterSectionPolicyJson> =>
  policies.reduce((acc, policy) => {
    acc[policy.section] = policy;
    return acc;
  }, createDefaultSectionPolicies());

export const formatKoreanLine = (line: string, options: FilterTemplateOption[] = []) => {
  if (line.trim().endsWith('= 1')) {
    const sanitize = (str: string) => str.replace(/\s+/g, '');
    const matchingOpt = options.find((opt) => sanitize(opt.line) === sanitize(line));
    if (matchingOpt) return matchingOpt.title;
  }
  let formatted = line
    .replace(/>=/g, '≥')
    .replace(/<=/g, '≤')
    .replace(/!=/g, '≠')
    .replace(/==/g, '=');
  formatted = formatted.replace(/-?\b\d+(?:\.\d+)?\b/g, (match) => {
    const num = Number(match);
    if (isNaN(num)) return match;

    if (!Number.isInteger(num) && num > -1 && num < 1 && num !== 0) {
      if (Math.abs(num) >= 0.0001) {
        return `${parseFloat((num * 100).toFixed(4))}%`;
      }
    }

    if (num >= 1000000000000) return `${num / 1000000000000}조`;
    if (num >= 100000000) return `${(num / 100000000).toLocaleString()}억`;
    if (num >= 10000) return `${(num / 10000).toLocaleString()}만`;
    return match;
  });
  return formatted;
};

export const getBadge = (title: string, line: string) => {
  if (title.includes('시가총액')) return 'CAP';
  if (title.includes('거래대금')) return 'LIQ';
  if (title.includes('관리종목') || title.includes('거래정지')) return 'STABLE';
  if (line.includes('MA') || title.includes('추세') || title.includes('정배열')) return 'MA';
  if (title.includes('모멘텀')) return 'MOM';
  if (title.includes('외국인')) return 'FLOW';
  if (title.includes('코스피') || line.includes('코스피지수')) return 'IDX';
  if (title.includes('VIX') || line.includes('VIX')) return 'VOLA';
  if (title.includes('환율') || line.includes('USDKRW')) return 'FX';
  if (title.includes('레짐')) return 'MACRO';
  if (title.includes('리스크')) return 'RISK';
  if (title.includes('비중')) return 'SIZE';
  if (title.includes('매수 제한')) return 'LIMIT';
  if (title.includes('청산') || title.includes('손절')) return 'EXIT';
  if (title.includes('보유')) return 'TIME';
  return 'FILT';
};
