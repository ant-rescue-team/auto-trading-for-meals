import React, { useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import { sectionCardTone } from '@/domains/strategy/constants';
import { Section } from '@/domains/strategy/types';

type StrategyNodeCardProps = {
  section: Section;
  line: string;
  isActive?: boolean;
  isSectionHighlighted?: boolean;
  editable?: boolean;
  compact?: boolean;
  onActivate?: () => void;
  onSave?: (line: string) => void;
  onDelete?: () => void;
};

type ParsedPart = { kind: 'text'; value: string } | { kind: 'number'; value: string };

const NUMBER_REGEX = /-?\d+(?:\.\d+)?/g;

const parseLineParts = (line: string): ParsedPart[] => {
  const parts: ParsedPart[] = [];
  let cursor = 0;
  NUMBER_REGEX.lastIndex = 0;
  let match = NUMBER_REGEX.exec(line);
  while (match) {
    const [numberText] = match;
    const start = match.index;
    const end = start + numberText.length;
    if (start > cursor) {
      parts.push({ kind: 'text', value: line.slice(cursor, start) });
    }
    parts.push({ kind: 'number', value: numberText });
    cursor = end;
    match = NUMBER_REGEX.exec(line);
  }
  if (cursor < line.length) {
    parts.push({ kind: 'text', value: line.slice(cursor) });
  }
  if (parts.length === 0) {
    parts.push({ kind: 'text', value: line });
  }
  return parts;
};

const buildLineFromNumbers = (parts: ParsedPart[], numbers: string[]): string => {
  let numberIndex = 0;
  return parts
    .map((part) => {
      if (part.kind === 'text') return part.value;
      const next = numbers[numberIndex] ?? part.value;
      numberIndex += 1;
      return next;
    })
    .join('');
};

export function StrategyNodeCard({
  section,
  line,
  isActive = false,
  isSectionHighlighted = false,
  editable = false,
  compact = false,
  onActivate,
  onSave,
  onDelete,
}: StrategyNodeCardProps) {
  const tone = sectionCardTone[section];
  const parsedParts = useMemo(() => parseLineParts(line), [line]);
  const initialNumbers = useMemo(
    () =>
      parsedParts
        .filter((part): part is { kind: 'number'; value: string } => part.kind === 'number')
        .map((part) => part.value),
    [parsedParts],
  );

  const commitNumberEdit = (numberIndex: number, nextValue: string) => {
    if (!editable || !onSave || initialNumbers.length === 0) return;
    const replaced = [...initialNumbers];
    replaced[numberIndex] = nextValue;
    const nextLine = buildLineFromNumbers(parsedParts, replaced).trim();
    if (!nextLine || nextLine === line) return;
    onSave(nextLine);
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onActivate}
      className={`w-full overflow-hidden rounded-xl border bg-white text-left shadow-sm transition ${tone.shell} ${
        isActive ? 'ring-2 ring-zinc-400' : isSectionHighlighted ? 'ring-1 ring-zinc-300' : ''
      }`}
    >
      <div className={`${compact ? 'px-1 py-1' : 'px-1.5 py-1.5'} ${tone.body}`}>
        <div className="flex items-start gap-1">
          <div className={`min-w-0 flex-1 rounded-md px-1 py-0.5 ${tone.row}`}>
            {editable && initialNumbers.length > 0 ? (
              <div>
                <div
                  className={`text-[9.8px] leading-tight font-extrabold tracking-tighter break-words whitespace-normal ${tone.value}`}
                >
                  {line}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-0.5">
                  {initialNumbers.map((value, numberIndex) => (
                    <label
                      key={`num-edit-${numberIndex}`}
                      className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-0.5 py-0.5 text-[9px] text-zinc-700"
                    >
                      값{numberIndex + 1}
                      <input
                        type="number"
                        defaultValue={value}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={(e) => commitNumberEdit(numberIndex, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="h-4 w-12 rounded border border-zinc-200 bg-white px-1 text-[10px] font-semibold text-zinc-900 outline-none focus:border-zinc-400"
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div
                className={`text-[9.8px] leading-tight font-extrabold tracking-tighter break-words whitespace-normal ${tone.value}`}
              >
                {line}
              </div>
            )}
          </div>
          {editable && onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="h-6 shrink-0 rounded border border-zinc-200 bg-white px-1.5 text-zinc-500 hover:bg-zinc-50"
              aria-label="조건 삭제"
              title="필터 삭제"
            >
              <Trash2 size={11} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
