import React from 'react';
import { sectionCardTone, sectionMeta, formatKoreanLine } from '@/domains/strategy/constants';
import { FilterTemplateOption, Section } from '@/domains/strategy/types';

type StrategyCompactSectionCardProps = {
  section: Section;
  lines: string[];
  options?: FilterTemplateOption[];
  selectedCount?: number;
  minSelectable?: number;
  maxSelectable?: number;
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
      className={`w-full text-left transition-all duration-200 ${onActivate ? 'cursor-pointer' : ''}`}
    >
      {/* 헤더: 컬러 도트 + 섹션 이름 */}
      <div className="mb-2 flex items-center gap-2">
        <span
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: tone.dotColor }}
        />
        <span className="text-[12px] font-bold text-zinc-700">{sectionMeta[section].code}</span>
      </div>

      {/* 컨텐츠: 간단한 pill 태그 */}
      {isEmpty ? (
        <div className="py-2 text-[10px] text-[#B0A898]">조건 없음</div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {lines
            .filter(
              (line) =>
                !line.includes('관리종목') &&
                !line.includes('거래정지') &&
                !line.includes('관심종목'),
            )
            .map((line, idx) => (
              <span
                key={`${section}-${idx}`}
                className="inline-block rounded-full border px-2 py-0.5 text-[10.2px] leading-snug font-medium"
                style={{
                  backgroundColor: `${tone.dotColor}14`,
                  borderColor: `${tone.dotColor}55`,
                  color: tone.dotColor,
                }}
              >
                {formatKoreanLine(line, options)}
              </span>
            ))}
        </div>
      )}
    </div>
  );
}
