import React from 'react';
import { Globe, Target, Shield, Flag, TrendingUp } from 'lucide-react';
import {
  sectionCardTone,
  sectionMeta,
  formatKoreanLine,
  getBadge,
} from '@/domains/strategy/constants';
import { FilterTemplateOption, Section } from '@/domains/strategy/types';

type StrategyCompactSectionCardProps = {
  section: Section;
  lines: string[];
  options?: FilterTemplateOption[];
  isActive?: boolean;
  editable?: boolean;
  onActivate?: () => void;
};

export function StrategyCompactSectionCard({
  section,
  lines,
  options = [],
  isActive = false,
  onActivate,
}: StrategyCompactSectionCardProps) {
  const tone = sectionCardTone[section];
  const isEmpty = lines.length === 0;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onActivate}
      className={`w-full overflow-hidden rounded-lg border bg-white text-left shadow-sm transition ${tone.shell} ${
        isActive ? 'ring-2 ring-zinc-400' : ''
      } ${onActivate ? 'cursor-pointer hover:shadow-md' : ''}`}
    >
      <div
        className={`flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold tracking-wider ${tone.head}`}
      >
        <div className="flex items-center gap-2">
          {(() => {
            const SectionIcon = {
              universe: Globe,
              entry: Target,
              regime: TrendingUp,
              sizing: Shield,
              exit: Flag,
            }[section];
            return <SectionIcon size={12} />;
          })()}
          {sectionMeta[section].code}
        </div>
      </div>
      <div className={`px-2.5 py-2 ${tone.body}`}>
        <div className="text-sm font-bold text-zinc-900">{tone.title}</div>
        {isEmpty ? (
          <div className="mt-2">
            <div className="text-xs text-zinc-500">
              상단에서 {sectionMeta[section].label} 필터 1개를 선택하세요
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-1.5">
            {lines
              .filter(
                (line) =>
                  !line.includes('관리종목') &&
                  !line.includes('거래정지') &&
                  !line.includes('관심종목'),
              )
              .map((line, idx) => {
                const sanitize = (str: string) => str.replace(/\s+/g, '');
                const appliedOption = options.find((opt) => sanitize(opt.line) === sanitize(line));
                return (
                  <div
                    key={`${section}-${idx}`}
                    className={`rounded-md px-2 py-1.5 text-xs ${tone.row}`}
                  >
                    <div className="mb-1 flex items-center gap-1.5">
                      <span className="rounded bg-zinc-100 px-1 py-0.5 text-[9px] font-bold text-emerald-700">
                        [{getBadge(appliedOption?.summaryName ?? '', line)}]
                      </span>
                      <span className="text-[10px] font-bold text-zinc-900">
                        {appliedOption?.summaryName ?? '선택 로직'}
                      </span>
                    </div>
                    <span
                      className={`block font-mono text-[10.5px] tracking-tight break-words whitespace-normal opacity-90 ${tone.value}`}
                    >
                      {formatKoreanLine(line, options)}
                    </span>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
}
