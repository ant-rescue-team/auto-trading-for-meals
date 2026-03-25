import React from 'react';
import { RecommendedStrategy } from '../../api/chatbotApi';
import { ArrowRight } from 'lucide-react';
import { formatKoreanLine, sectionMeta, sectionCardTone } from '@/domains/strategy/constants';
import { Section, FilterTemplateOption } from '@/domains/strategy/types';

const NUMBER_REGEX = /-?\d+(?:\.\d+)?/g;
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
      const matched = presets.some((preset: string) => equalsNumericToken(candidate, preset));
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

interface StrategyPreviewCardProps {
  strategy: RecommendedStrategy;
  templateOptions?: Record<string, FilterTemplateOption[]>;
  onApply: () => void;
}

export const StrategyPreviewCard: React.FC<StrategyPreviewCardProps> = ({
  strategy,
  templateOptions,
  onApply,
}) => {
  return (
    <div className="mr-4 ml-11 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-100/80">
      <div className="flex items-center justify-between bg-[#6F8F5B] px-4 py-3">
        <h4 className="line-clamp-1 text-sm font-bold text-white">{strategy.name}</h4>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-medium text-white">
          AI 추천
        </span>
      </div>

      <div className="space-y-3 p-4">
        <p className="text-xs leading-normal text-slate-600 italic">
          &quot;{strategy.description}&quot;
        </p>

        <div className="flex flex-wrap gap-2 py-1">
          <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700">
            <span className="text-[9px] opacity-60">시장</span>
            {strategy.scope.universeMarkets.join(', ')}
          </div>

          {strategy.buyPriority?.primaryCode && (
            <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700">
              <span className="text-[9px] opacity-60">1순위</span>
              {strategy.buyPriority.primaryCode === 'per-ttm'
                ? 'PER'
                : strategy.buyPriority.primaryCode
                    .split('-')
                    .map((s) => {
                      const upper = s.toUpperCase();
                      if (
                        ['PBR', 'PER', 'PSR', 'PCR', 'ROE', 'ROA', 'EPS', 'BPS'].includes(upper)
                      ) {
                        return upper;
                      }
                      return s.charAt(0).toUpperCase() + s.slice(1);
                    })
                    .join(' ')}
              <span className="font-medium opacity-50">
                ({strategy.buyPriority.primaryDirection === 'DESC' ? '높은 순' : '낮은 순'})
              </span>
            </div>
          )}
          {strategy.buyPriority?.secondaryCode && (
            <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700">
              <span className="text-[9px] opacity-60">2순위</span>
              {strategy.buyPriority.secondaryCode === 'per-ttm'
                ? 'PER'
                : strategy.buyPriority.secondaryCode
                    .split('-')
                    .map((s) => {
                      const upper = s.toUpperCase();
                      if (
                        ['PBR', 'PER', 'PSR', 'PCR', 'ROE', 'ROA', 'EPS', 'BPS'].includes(upper)
                      ) {
                        return upper;
                      }
                      return s.charAt(0).toUpperCase() + s.slice(1);
                    })
                    .join(' ')}
              <span className="font-medium opacity-50">
                ({strategy.buyPriority.secondaryDirection === 'DESC' ? '높은 순' : '낮은 순'})
              </span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="h-1 w-1 rounded-full bg-slate-400"></div>
            <span className="text-[10.5px] font-bold tracking-widest text-slate-500">
              포함 조건
            </span>
          </div>
          <div className="flex flex-col gap-3 border-l-2 border-slate-100/80 pl-3">
            {Object.entries(strategy.rulesBySection).map(([section, rules]) => {
              const displayRules = rules;
              if (displayRules.length === 0) return null;

              const sectionType = section as Section;
              const sectionLabel = sectionMeta[sectionType]
                ? sectionMeta[sectionType].label
                : section;

              return (
                <div key={section} className="flex flex-col gap-1.5">
                  <div
                    className={`text-[10.5px] font-extrabold tracking-wider ${sectionCardTone[sectionType].value}`}
                  >
                    {sectionLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {displayRules.map((rule, idx) => {
                      const options = templateOptions?.[sectionType] || [];
                      const template = options.find((o: FilterTemplateOption) => o.id === rule.id);
                      let displayText = rule.id;

                      if (template) {
                        let formatted = template.line;
                        if (rule.parameters && rule.parameters.length > 0) {
                          formatted = injectTemplateParameters(
                            formatted,
                            template,
                            rule.parameters,
                          );
                        }
                        displayText = formatKoreanLine(formatted);
                      }

                      return (
                        <div
                          key={`${section}-${idx}`}
                          className={`rounded border px-2 py-1 text-[10px] font-medium ${sectionCardTone[sectionType].shell} ${sectionCardTone[sectionType].row} ${sectionCardTone[sectionType].value}`}
                        >
                          {displayText}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          onClick={onApply}
          className="mt-2 flex w-full transform items-center justify-center gap-2 rounded-full bg-[#6F8F5B] py-2.5 text-xs font-bold text-white shadow-md shadow-slate-200 transition-all duration-200 hover:bg-[#5E7A4D] active:scale-[0.98]"
        >
          전략 적용하기
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
