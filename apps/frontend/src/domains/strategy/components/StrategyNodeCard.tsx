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
    () => parsedParts.filter((part): part is { kind: 'number'; value: string } => part.kind === 'number').map((part) => part.value),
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
      className={`w-full overflow-hidden rounded-xl border border-white/20 bg-black/20 text-left shadow-[0_0_0_1px_rgba(255,255,255,0.06)] transition ${tone.shell} ${
        isActive ? 'ring-2 ring-white/60' : isSectionHighlighted ? 'ring-1 ring-white/30' : ''
      }`}
    >
      <div className={`${compact ? 'px-2 py-1.5' : 'px-2 py-2'} ${tone.body}`}>
        <div className="flex items-start gap-1.5">
          <div className={`min-w-0 flex-1 rounded-md px-1.5 py-1 ${tone.row} bg-black/35`}>
            {editable && initialNumbers.length > 0 ? (
              <div>
                <div className={`text-xs font-semibold leading-snug whitespace-normal break-words ${tone.value}`}>
                  {line}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {initialNumbers.map((value, numberIndex) => (
                    <label
                      key={`num-edit-${numberIndex}`}
                      className="inline-flex items-center gap-1 rounded border border-white/20 bg-black/25 px-1 py-0.5 text-[10px] text-zinc-200"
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
                        className="h-5 w-16 rounded border border-white/25 bg-black/35 px-1 text-[11px] font-semibold text-zinc-100 outline-none focus:border-white/45"
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className={`text-xs font-semibold leading-snug whitespace-normal break-words ${tone.value}`}>{line}</div>
            )}
          </div>
          {editable && onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="h-6 shrink-0 rounded border border-white/20 bg-black/25 px-1.5 text-zinc-100 hover:bg-black/45"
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
