import React from 'react';
import { RecommendedStrategy } from '../../api/chatbotApi';
import { ArrowRight } from 'lucide-react';
import { formatKoreanLine, sectionMeta } from '@/domains/strategy/constants';
import { Section } from '@/domains/strategy/types';

interface StrategyPreviewCardProps {
  strategy: RecommendedStrategy;
  onApply: () => void;
}

export const StrategyPreviewCard: React.FC<StrategyPreviewCardProps> = ({ strategy, onApply }) => {
  return (
    <div className="mr-4 ml-11 overflow-hidden rounded-xl border border-indigo-100 bg-white shadow-lg shadow-indigo-50/50">
      <div className="flex items-center justify-between border-b border-indigo-100 bg-indigo-50/50 px-4 py-3">
        <h4 className="line-clamp-1 text-sm font-bold text-indigo-900">{strategy.name}</h4>
        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-medium text-white">
          AI 추천
        </span>
      </div>

      <div className="space-y-3 p-4">
        <p className="text-xs leading-normal text-slate-600 italic">
          &quot;{strategy.description}&quot;
        </p>

        <div className="flex flex-wrap gap-2 py-1">
          <div className="flex items-center gap-1.5 rounded-md border border-indigo-100 bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-700">
            <span className="text-[9px] opacity-60">시장</span>
            {strategy.scope.universeMarkets.join(', ')}
          </div>
          {strategy.scope.sectorScope?.majors?.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-md border border-emerald-100 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">
              <span className="text-[9px] opacity-60">업종</span>
              {strategy.scope.sectorScope.majors.length}개 분야
            </div>
          )}
          {strategy.buyPriority?.primaryCode && (
            <div className="flex items-center gap-1.5 rounded-md border border-amber-100 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
              <span className="text-[9px] opacity-60">1순위</span>
              {strategy.buyPriority.primaryCode
                .split('-')
                .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
                .join(' ')}
              <span className="font-medium opacity-50">
                ({strategy.buyPriority.primaryDirection === 'DESC' ? '높은 순' : '낮은 순'})
              </span>
            </div>
          )}
          {strategy.buyPriority?.secondaryCode && (
            <div className="flex items-center gap-1.5 rounded-md border border-orange-100 bg-orange-50 px-2 py-1 text-[10px] font-bold text-orange-700">
              <span className="text-[9px] opacity-60">2순위</span>
              {strategy.buyPriority.secondaryCode
                .split('-')
                .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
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
              const displayRules = rules.filter(
                (rule) =>
                  !rule.expression.includes('관리종목') &&
                  !rule.expression.includes('거래정지') &&
                  !rule.expression.includes('관심종목'),
              );
              if (displayRules.length === 0) return null;

              const sectionType = section as Section;
              const sectionLabel = sectionMeta[sectionType]
                ? sectionMeta[sectionType].label
                : section;

              return (
                <div key={section} className="flex flex-col gap-1.5">
                  <div className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">
                    {sectionLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {displayRules.map((rule, idx) => (
                      <div
                        key={`${section}-${idx}`}
                        className="rounded border border-slate-200 bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600"
                      >
                        {formatKoreanLine(rule.expression)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          onClick={onApply}
          className="mt-2 flex w-full transform items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-100 transition-all hover:bg-indigo-700 active:scale-[0.98]"
        >
          전략 적용하기
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
