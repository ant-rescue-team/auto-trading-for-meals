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
  entry: { code: 'UNIVERSE', label: '유니버스 필터', step: 1 },
  ranking: { code: 'ENTRY', label: '진입 조건', step: 2 },
  risk: { code: 'REGIME', label: '시장 필터(레짐)', step: 3 },
  execution: { code: 'SIZING', label: '리스크 관리(사이징)', step: 4 },
  exit: { code: 'EXIT', label: '청산 조건', step: 5 },
};

export const sections: Section[] = ['entry', 'ranking', 'risk', 'execution', 'exit'];

export const sectionMaxFilters: Record<Section, number> = {
  entry: 4,
  ranking: 3,
  risk: 2,
  execution: 5,
  exit: 4,
};

export const sectionCardTone: Record<Section, SectionCardTone> = {
  entry: {
    shell: 'border-cyan-400/80',
    head: 'bg-cyan-500/90 text-cyan-100',
    body: 'bg-cyan-950/70',
    row: 'bg-cyan-900/50',
    value: 'text-cyan-200',
    title: '유니버스 필터',
    keyLabel: '필터',
  },
  ranking: {
    shell: 'border-emerald-400/80',
    head: 'bg-emerald-500/90 text-emerald-100',
    body: 'bg-emerald-950/70',
    row: 'bg-emerald-900/50',
    value: 'text-emerald-200',
    title: '진입 조건',
    keyLabel: '엔트리',
  },
  exit: {
    shell: 'border-rose-400/80',
    head: 'bg-rose-500/90 text-rose-100',
    body: 'bg-rose-950/70',
    row: 'bg-rose-900/50',
    value: 'text-rose-200',
    title: '청산 조건',
    keyLabel: '청산',
  },
  risk: {
    shell: 'border-sky-400/80',
    head: 'bg-sky-500/90 text-sky-100',
    body: 'bg-sky-950/70',
    row: 'bg-sky-900/50',
    value: 'text-sky-200',
    title: '시장 필터(레짐)',
    keyLabel: '레짐',
  },
  execution: {
    shell: 'border-amber-400/80',
    head: 'bg-amber-500/90 text-amber-100',
    body: 'bg-amber-950/70',
    row: 'bg-amber-900/50',
    value: 'text-amber-200',
    title: '리스크 관리(사이징)',
    keyLabel: '사이징',
  },
};

export const dataOptions: DataOption[] = [
  { id: 'all-kospi', label: 'KOSPI 전체', summary: '유니버스 대상' },
  { id: 'all-kosdaq', label: 'KOSDAQ 전체', summary: '유니버스 대상' },
  { id: '005930', label: '삼성전자(005930)', summary: '단일 종목 대상' },
  { id: '035720', label: '카카오(035720)', summary: '단일 종목 대상' },
];

export const emptyStrategy = (): StrategyMap => ({
  entry: [],
  exit: [],
  ranking: [],
  risk: [],
  execution: [],
});

export const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const getNodeKey = (dataId: string, section: Section, idx: number) =>
  `${dataId}:${section}:${idx}`;

export const createEmptyFilterTemplateOptionsBySection = (): Record<
  Section,
  FilterTemplateOption[]
> => ({
  entry: [],
  ranking: [],
  risk: [],
  execution: [],
  exit: [],
});

export const createDefaultSectionPolicies = (): Record<Section, FilterSectionPolicyJson> => ({
  entry: { section: 'entry', selectionMode: 'choose', minSelectable: 1, maxSelectable: 4 },
  ranking: { section: 'ranking', selectionMode: 'choose', minSelectable: 1, maxSelectable: 3 },
  risk: { section: 'risk', selectionMode: 'choose', minSelectable: 1, maxSelectable: 2 },
  execution: { section: 'execution', selectionMode: 'required_all', minSelectable: 5, maxSelectable: 5 },
  exit: { section: 'exit', selectionMode: 'base_plus_optional', minSelectable: 2, maxSelectable: 3 },
});

export const toFilterTemplateOption = (item: FilterTemplateJson): FilterTemplateOption => ({
  id: item.id,
  section: item.section,
  kind: item.kind,
  filterName: item.filterName,
  summaryName: item.summaryName,
  detailDescription: item.detailDescription,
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
  formatted = formatted.replace(/\b\d+(?:\.\d+)?\b/g, (match) => {
    const num = Number(match);
    if (isNaN(num)) return match;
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
