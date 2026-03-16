import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Info, Trash2, Globe, Target, Activity, Shield, Flag, TrendingUp, X } from 'lucide-react';
import { emptyStrategy, getNodeKey, sectionCardTone, sectionMaxFilters, sectionMeta, sections, formatKoreanLine, getBadge } from '@/domains/strategy/constants';
import {
  DataBlock,
  FilterTemplateOption,
  SavedStrategy,
  Section,
  StrategyMap,
} from '@/domains/strategy/types';
import { StrategyNodeCard } from '@/domains/strategy/components/StrategyNodeCard';
import { StrategyCompactSectionCard } from '@/domains/strategy/components/StrategyCompactSectionCard';
import { StrategyScopeEditor } from '@/domains/strategy/components/StrategyScopeEditor';
import Tooltip from '@/components/ui/Tooltip';

const NUMBER_REGEX = /-?\d+(?:\.\d+)?/g;

type TemplateDraft = {
  optionLine: string;
  numbers: string[];
};

type LinePart = { kind: 'text'; value: string } | { kind: 'number'; value: string };

const extractNumbers = (line: string): string[] => {
  NUMBER_REGEX.lastIndex = 0;
  const matches = line.match(NUMBER_REGEX);
  return matches ? [...matches] : [];
};

const replaceNumbers = (line: string, numbers: string[]): string => {
  NUMBER_REGEX.lastIndex = 0;
  let index = 0;
  return line.replace(NUMBER_REGEX, (matched) => {
    const next = numbers[index];
    index += 1;
    return next ?? matched;
  });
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

const normalizeStrategy = (value: Partial<StrategyMap> | null | undefined): StrategyMap => ({
  entry: Array.isArray(value?.entry) ? [...value.entry] : [],
  exit: Array.isArray(value?.exit) ? [...value.exit] : [],
  ranking: Array.isArray(value?.ranking) ? [...value.ranking] : [],
  risk: Array.isArray(value?.risk) ? [...value.risk] : [],
  execution: Array.isArray(value?.execution) ? [...value.execution] : [],
});

const formatLineParams = (line: string, parameterCount?: number): string => {
  const resolvedCount = parameterCount ?? extractNumbers(line).length;
  if (resolvedCount <= 0) return '파라미터 없음';
  const numbers = extractNumbers(line);
  if (numbers.length === 0) return `파라미터 ${resolvedCount}개`;
  return `파라미터 ${resolvedCount}개 (${numbers.join(' / ')})`;
};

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
  onEnterEditMode: (dataId: string) => void;
  onCompleteStrategy: (dataId: string) => void;
  onCancelStrategy?: (dataId: string) => void;
  onDeleteStrategy?: (dataId: string) => void;
  savedStrategies: SavedStrategy[];
  applySavedStrategy: (dataId: string, savedStrategyId: string) => void;
  filterTemplateOptionsBySection: Record<Section, FilterTemplateOption[]>;
  onApplyTemplateLine: (dataId: string, section: Section, line: string) => void;
  onReplaceTemplateLine: (dataId: string, section: Section, fromLine: string, toLine: string) => void;
  onRemoveTemplateLine: (dataId: string, section: Section, line: string) => void;
  onReopenEditMode: (dataId: string, section?: Section) => void;
  setViewportRef: (dataId: string, el: HTMLDivElement | null) => void;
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
  onEnterEditMode,
  onCompleteStrategy,
  onCancelStrategy,
  onDeleteStrategy,
  savedStrategies,
  applySavedStrategy,
  filterTemplateOptionsBySection,
  onApplyTemplateLine,
  onReplaceTemplateLine,
  onRemoveTemplateLine,
  onReopenEditMode,
  setViewportRef,
}: StrategyBoardProps) {
  const [infoOpenDataId, setInfoOpenDataId] = useState<string | null>(null);
  const [scopeOpenDataId, setScopeOpenDataId] = useState<string | null>(null);
  const [replaceDropdownDataId, setReplaceDropdownDataId] = useState<string | null>(null);
  const [openAdvancedEditorBySection, setOpenAdvancedEditorBySection] = useState<Record<string, boolean>>({});
  const [templateDraftBySection, setTemplateDraftBySection] = useState<Record<string, TemplateDraft>>({});
  const blockContainerRefMap = useRef<Record<string, HTMLDivElement | null>>({});
  const visibleBlockIdsKey = visibleBlocks.map((item) => item.id).join('|');
  const isAllBlocksCompletedCompact =
    visibleBlocks.length > 0 && visibleBlocks.every((block) => block.isCompleted && block.mode === 'preset');
  void _canvasZoom;

  useEffect(() => {
    if (!selectedDataId) return;
    const target = blockContainerRefMap.current[selectedDataId];
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selectedDataId, visibleBlockIdsKey]);

  return (
    <div className={`hide-scrollbar min-w-0 overflow-x-hidden ${isAllBlocksCompletedCompact ? 'overflow-visible' : 'h-full overflow-y-auto'}`}>
      <div className="space-y-4">
        {visibleBlocks.map((block) => {
          const safeStrategies = (strategies ?? {}) as Record<string, Partial<StrategyMap> | undefined>;
          const rowStrategy = normalizeStrategy(safeStrategies[block.id] ?? emptyStrategy());
          const rowCount = sections.reduce((sum, key) => sum + rowStrategy[key].length, 0);
          const canEditInBoard = isSidebarOpen && selectedDataId === block.id && block.mode === 'custom';
          const isCompact = Boolean(block.isCompleted) && !canEditInBoard;
          const isAnyBlockEditing = visibleBlocks.some((b) => isSidebarOpen && selectedDataId === b.id && b.mode === 'custom' && !b.isCompleted);
          const isOtherEditing = isAnyBlockEditing && !canEditInBoard;

          // 완료된 전략 → 미니 카드 (Pipeline UI)
          if (isCompact) {
            return (
              <div
                key={block.id}
                ref={(el) => { blockContainerRefMap.current[block.id] = el; }}
                className={`rounded-xl border p-3 transition ${isOtherEditing ? 'pointer-events-none border-zinc-800 bg-zinc-950/30 opacity-40' : 'border-zinc-700 bg-zinc-900/40 hover:border-zinc-500 cursor-pointer'}`}
                onClick={() => { if (!isOtherEditing) { onEnterEditMode(block.id); } }}
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-zinc-100">{block.strategyName}</span>
                  </div>
                  <button type="button" className="text-[10px] text-zinc-400 hover:text-zinc-200">상세 보기</button>
                </div>
                
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] hide-scrollbar">
                  {sections.map((s, idx) => {
                    const lines = rowStrategy[s];
                    if (lines.length === 0) return null;
                    const tone = sectionCardTone[s];
                    const options = filterTemplateOptionsBySection[s] ?? [];
                    
                    const summaries = lines.map((line) => formatKoreanLine(line, options));
                    const summaryText = summaries.length > 2 ? `${summaries[0]} 외 ${summaries.length - 1}개` : summaries.join(' + ');
                    
                    const SectionIcon = {
                      entry: Globe,
                      ranking: Target,
                      risk: TrendingUp,
                      execution: Shield,
                      exit: Flag,
                    }[s];

                    return (
                      <React.Fragment key={`${block.id}-pipe-${s}`}>
                        {idx > 0 && <span className="text-zinc-400 font-bold flex-shrink-0">→</span>}
                        <div className="flex flex-shrink-0 flex-col gap-0.5 rounded bg-black/20 px-2 py-1.5 border border-white/5">
                          <div className={`flex items-center gap-1 text-[9.5px] font-bold tracking-tight ${tone.head}`}>
                            <SectionIcon className="w-3 h-3" />
                            {sectionMeta[s].label}
                          </div>
                          <div className="text-[10px] text-zinc-300 font-medium">
                             {summaryText}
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
          const lockedEditSection = canEditInBoard ? block.editingSection ?? null : null;
          const isSingleSectionEdit = canEditInBoard && lockedEditSection !== null;
          const effectiveActiveSection = lockedEditSection ?? activeSection;
          const activeSectionIndex = effectiveActiveSection ? sections.indexOf(effectiveActiveSection) : -1;
          const selectableStrategies = savedStrategies.filter((item) => item.id !== block.savedStrategyId);
          const canCompleteStrategy = sections.every((section) => rowStrategy[section].length > 0);
          const hasCompletedOnce = Boolean(block.hasCompletedOnce);
          const isEditMode = hasCompletedOnce;

          const activateSection = (section: Section) => {
            if (block.isCompleted || (isSingleSectionEdit && lockedEditSection !== section)) {
              onReopenEditMode(block.id, section);
              return;
            }
            // 편집 모드: 섹션 자유 이동 허용
            if (isEditMode && canEditInBoard) {
              onReopenEditMode(block.id, section);
              return;
            }
            // 생성 모드: 섹션 직접 클릭 차단 (다음 단계 버튼으로만 이동)
            if (canEditInBoard && !isSingleSectionEdit) return;
            setSelectedDataId(block.id);
            setActiveSection(section);
          };

          return (
            <div key={block.id} ref={(el) => { blockContainerRefMap.current[block.id] = el; }} className="relative flex w-full items-start justify-center">
              <div
                className={`min-w-0 w-full rounded-xl border ${isCompact ? 'p-2.5' : 'p-3'} ${selectedDataId === block.id ? 'border-zinc-300 bg-zinc-900/45' : 'border-zinc-700 bg-zinc-900/35'}`}
                onClick={() => setSelectedDataId(block.id)}
              >
                <div className={isCompact ? 'mb-2' : 'mb-3'}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {canEditInBoard ? (
                        <input
                          type="text"
                          value={block.strategyName}
                          onChange={(e) => updateStrategyName(block.id, e.target.value)}
                          className="w-[240px] bg-transparent text-base font-semibold text-zinc-100 outline-none border-b border-transparent focus:border-emerald-500 hover:border-zinc-700 transition-colors placeholder:text-zinc-600"
                          placeholder="전략 이름"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <div className={`${isCompact ? 'text-sm' : 'text-base'} font-semibold text-zinc-100`}>{block.strategyName}</div>
                      )}
                      {block.isCompleted && <span className="rounded-md border border-emerald-300/40 bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-200">완료</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      {!canEditInBoard && !hasCompletedOnce && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); setReplaceDropdownDataId((prev) => (prev === block.id ? null : block.id)); }} className="rounded-md border border-zinc-600 bg-zinc-900/70 px-2 py-1 text-xs text-zinc-100 hover:bg-zinc-800">전략 교체</button>
                      )}
                      
                      {canEditInBoard && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInfoOpenDataId((prev) => (prev === block.id ? null : block.id));
                              setScopeOpenDataId((prev) => (prev === block.id ? null : prev));
                            }}
                            className="rounded-md border border-zinc-600 bg-zinc-900/70 px-2 py-1 text-xs text-zinc-100 hover:bg-zinc-800"
                          >
                            정보 수정
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setScopeOpenDataId((prev) => (prev === block.id ? null : block.id));
                              setInfoOpenDataId((prev) => (prev === block.id ? null : prev));
                            }}
                            className="rounded-md border border-zinc-600 bg-zinc-900/70 px-2 py-1 text-xs text-zinc-100 hover:bg-zinc-800"
                          >
                            종목/업종 선택
                          </button>
                        </>
                      )}

                      {hasCompletedOnce && canEditInBoard && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); if (confirm('정말로 이 전략을 삭제하시겠습니까?')) onDeleteStrategy?.(block.id); }} className="flex items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1 text-xs text-red-400 hover:bg-red-500/20">
                          <Trash2 size={12} className="mr-1" />
                          삭제
                        </button>
                      )}

                      {canEditInBoard && !hasCompletedOnce && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); onCancelStrategy?.(block.id); }} className="rounded-md border border-zinc-600 bg-zinc-900/70 px-3 py-1.5 text-xs font-bold text-zinc-100 hover:bg-zinc-800">취소</button>
                      )}
                      
                      {canEditInBoard && hasCompletedOnce && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); onCompleteStrategy(block.id); }} className="rounded-md border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-900 hover:bg-white">완료</button>
                      )}
                    </div>
                  </div>

                  {replaceDropdownDataId === block.id && !canEditInBoard && (
                    <div className="mt-2 max-h-40 overflow-y-auto rounded-md border border-zinc-700 bg-zinc-950/80 p-1">
                      {selectableStrategies.length === 0 ? <div className="px-2 py-1 text-xs text-zinc-400">교체 가능한 전략이 없습니다.</div> : selectableStrategies.map((item) => (
                        <button key={`replace-${block.id}-${item.id}`} type="button" onClick={() => { applySavedStrategy(block.id, item.id); setReplaceDropdownDataId(null); }} className="mb-1 w-full rounded border border-zinc-700 bg-zinc-900/70 px-2 py-1.5 text-left hover:bg-zinc-800">
                          <div className="text-xs font-semibold text-zinc-100">{item.name}</div>
                          <div className="text-[11px] text-zinc-400">{item.updatedAt}</div>
                        </button>
                      ))}
                    </div>
                  )}

                </div>

                <div ref={(el) => setViewportRef(block.id, el)} className={`rounded-lg border border-zinc-700/80 bg-zinc-950/50 p-2 ${isCompact ? 'overflow-hidden' : 'overflow-visible'}`}>
                  <div className="grid w-full grid-cols-1 gap-2 xl:grid-cols-5">
                    {sections.map((section) => {
                      const lines = rowStrategy[section];
                      const isCurrentSection = canEditInBoard && effectiveActiveSection === section;
                      const currentSectionIndex = sections.indexOf(section);
                      const isPastSection = canEditInBoard && !isSingleSectionEdit && !isEditMode && activeSectionIndex >= 0 && currentSectionIndex < activeSectionIndex;
                      const isNonActiveEditSection = canEditInBoard && isEditMode && !isCurrentSection;
                      const isCollapsedSection = isCompact || (isSingleSectionEdit && section !== lockedEditSection) || isPastSection || isNonActiveEditSection;
                      const isFutureSection = canEditInBoard && !isSingleSectionEdit && !isEditMode && activeSectionIndex >= 0 && currentSectionIndex > activeSectionIndex;
                      const tone = sectionCardTone[section];
                      const pickerKey = `${block.id}:${section}`;
                      const options = filterTemplateOptionsBySection[section] ?? [];
                      const maxFilters = sectionMaxFilters[section];
                      const isSectionFull = lines.length >= maxFilters;
                      const draft = templateDraftBySection[pickerKey];
                      const highlightedLine = draft?.optionLine ?? '';
                      const isAdvancedOpen = Boolean(openAdvancedEditorBySection[pickerKey]);
                      const nextSectionIndex = currentSectionIndex + 1;
                      const hasNextSection = nextSectionIndex < sections.length;

                      const openTemplatePicker = (seedLine?: string) => {
                        const targetLine = seedLine ?? lines[0] ?? '';
                        setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false }));
                        setTemplateDraftBySection((prev) => {
                          if (!targetLine) {
                            const next = { ...prev };
                            delete next[pickerKey];
                            return next;
                          }
                          return { ...prev, [pickerKey]: { optionLine: targetLine, numbers: extractNumbers(targetLine) } };
                        });
                      };

                      const goToNextSection = () => {
                        if (!hasNextSection) return;
                        const next = sections[nextSectionIndex];
                        setActiveSection(next);
                      };

                      if (isCollapsedSection) {
                        return (
                          <StrategyCompactSectionCard
                            key={`${block.id}:${section}:summary`}
                            section={section}
                            lines={lines}
                            isActive={isCurrentSection}
                            onActivate={() => {
                              activateSection(section);
                              openTemplatePicker();
                            }}
                          />
                        );
                      }

                      return (
                        <div key={`${block.id}:${section}`} className="touch-none" style={{ opacity: isFutureSection ? 0.62 : 0.98 }}>
                          <div className={`relative flex h-full min-h-[220px] flex-col overflow-hidden rounded-xl border ${tone.shell} ${isCurrentSection ? 'ring-1 ring-white/35' : ''}`}>
                            <div className={`absolute inset-0 ${tone.body}`} />
                            <div className={`relative flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold tracking-wider ${tone.head}`}>
                              <div className="flex items-center gap-1.5">
                                {(() => {
                                  const SectionIconExpanded = {
                                    entry: Globe,
                                    ranking: Target,
                                    risk: TrendingUp,
                                    execution: Shield,
                                    exit: Flag,
                                  }[section];
                                  return <SectionIconExpanded className="w-3.5 h-3.5" />;
                                })()}
                                <span>{sectionMeta[section].code}</span>
                              </div>
                              <span className={`rounded-md border border-white/30 bg-black/20 px-1.5 py-0.5 text-[9px] text-zinc-100 ${isSectionFull ? 'border-emerald-300/40' : ''}`}>{lines.length}/{maxFilters}</span>
                            </div>

                            {canEditInBoard ? (
                              <div className="relative z-10 flex flex-1 flex-col px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
                                {isFutureSection ? (
                                  <div className="flex h-full items-center justify-center rounded-md border border-dashed border-white/25 bg-black/20 px-2 text-[11px] font-medium text-zinc-300">이전 단계 선택 후 진행</div>
                                ) : (
                                  <div className="space-y-1.5">
                                    {/* ── 추가된 아이템 목록 (칩 형태) ── */}
                                    {lines.length > 0 && !isCurrentSection && (
                                      <div className="space-y-1">
                                        <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">추가된 필터</div>
                                        {lines.map((appliedLine, appliedIndex) => {
                                          const appliedOption = options.find((option) => option.line === appliedLine);
                                          const appliedParameterCount = appliedOption?.parameterCount ?? extractNumbers(appliedLine).length;
                                          const canAdjustAppliedLine = appliedParameterCount > 0 && (appliedOption?.isAdjustable ?? true);
                                          const activeDraft = templateDraftBySection[pickerKey];
                                          const isEditingAppliedLine = isAdvancedOpen && activeDraft?.optionLine === appliedLine;

                                          return (
                                            <div key={`${pickerKey}-selected-${appliedIndex}-${appliedLine}`} className="rounded-md border border-emerald-300/30 bg-emerald-500/10 px-2 py-1.5">
                                              <div className="flex items-center justify-between gap-2">
                                                <div className="flex min-w-0 items-center gap-1">
                                                  <span className="rounded bg-black/40 px-1 py-0.5 text-[8.5px] font-bold text-emerald-300">[{getBadge(appliedOption?.summaryName ?? '', appliedLine)}]</span>
                                                  <div className="truncate text-[10px] font-semibold text-zinc-100">{appliedOption?.summaryName ?? '선택 로직'}</div>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      onRemoveTemplateLine(block.id, section, appliedLine);
                                                      setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false }));
                                                      setTemplateDraftBySection((prev) => {
                                                        const next = { ...prev };
                                                        delete next[pickerKey];
                                                        return next;
                                                      });
                                                    }}
                                                    className="rounded border border-rose-300/30 bg-rose-500/15 px-1 py-0.5 text-rose-100 hover:bg-rose-500/25"
                                                    title="삭제"
                                                    aria-label="삭제"
                                                  >
                                                    <Trash2 className="h-3 w-3" />
                                                  </button>
                                                  {canAdjustAppliedLine && (
                                                    <button
                                                      type="button"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: !isEditingAppliedLine }));
                                                        setTemplateDraftBySection((prev) => ({
                                                          ...prev,
                                                          [pickerKey]: { optionLine: appliedLine, numbers: extractNumbers(appliedLine) },
                                                        }));
                                                      }}
                                                      className="rounded border border-white/25 bg-black/20 px-1.5 py-0.5 text-[10px] text-zinc-100 hover:bg-white/10"
                                                    >
                                                      조정
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                              <div className="mt-0.5 px-0.5 text-[10.5px] font-mono tracking-tight text-zinc-300">{formatKoreanLine(appliedLine, options)}</div>

                                              {canAdjustAppliedLine && isEditingAppliedLine && activeDraft && (
                                                <div className="mt-1 rounded border border-white/20 bg-black/25 px-2 py-1" onClick={(e) => e.stopPropagation()}>
                                                  <div className="rounded border border-white/15 bg-black/25 px-1.5 py-1 text-[10px] text-zinc-200">
                                                    {(() => {
                                                      const parts = splitLineByNumbers(activeDraft.optionLine);
                                                      let currentNumberIndex = 0;
                                                      return (
                                                        <div className="flex flex-wrap items-center gap-0.5 leading-snug">
                                                          {parts.map((part, partIndex) => {
                                                            if (part.kind === 'text') return <span key={`${pickerKey}-text-${appliedIndex}-${partIndex}`} className="whitespace-pre-wrap">{part.value}</span>;
                                                            const numberIndex = currentNumberIndex;
                                                            currentNumberIndex += 1;
                                                            const value = activeDraft.numbers[numberIndex] ?? part.value;
                                                            return (
                                                              <span key={`${pickerKey}-num-${appliedIndex}-${partIndex}`} className="inline-flex items-center"><span>[</span><input type="number" value={value} onChange={(e) => { const nextValue = e.target.value; setTemplateDraftBySection((prev) => { const currentDraft = prev[pickerKey]; if (!currentDraft) return prev; const nextNumbers = [...currentDraft.numbers]; nextNumbers[numberIndex] = nextValue; return { ...prev, [pickerKey]: { ...currentDraft, numbers: nextNumbers } }; }); }} className="mx-0.5 h-5 w-16 rounded border border-white/25 bg-black/35 px-1 text-[11px] font-semibold text-zinc-100 outline-none focus:border-white/45" /><span>]</span></span>
                                                            );
                                                          })}
                                                        </div>
                                                      );
                                                    })()}
                                                  </div>
                                                  <div className="mt-1 flex justify-end gap-1">
                                                    <button type="button" onClick={() => { setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false })); setTemplateDraftBySection((prev) => { const next = { ...prev }; delete next[pickerKey]; return next; }); }} className="rounded border border-white/20 bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 hover:bg-white/10">취소</button>
                                                    <button type="button" onClick={() => { const currentDraft = templateDraftBySection[pickerKey]; if (!currentDraft) return; const replacedLine = replaceNumbers(currentDraft.optionLine, currentDraft.numbers).trim(); if (!replacedLine) return; onReplaceTemplateLine(block.id, section, appliedLine, replacedLine); setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false })); setTemplateDraftBySection((prev) => { const next = { ...prev }; delete next[pickerKey]; return next; }); }} className="rounded border border-white/25 bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-zinc-100 hover:bg-white/25">저장</button>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })}
                                        <div className="border-b border-white/10" />
                                      </div>
                                    )}

                                    {/* ── 선택 가능한 옵션 목록 (항상 표시) ── */}
                                    <div className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">필터 선택</div>
                                    {options.map((option) => {
                                      const isOptionSelected = lines.includes(option.line);
                                      const isDisabledByLimit = !isOptionSelected && isSectionFull;
                                      const canAdjust = isOptionSelected && option.parameterCount > 0 && (option.isAdjustable ?? true);
                                      const activeDraft = templateDraftBySection[pickerKey];
                                      const isEditing = isAdvancedOpen && activeDraft?.optionLine === option.line;
                                      return (
                                        <div key={`${section}-${option.id}`} onClick={() => { if (!isOptionSelected && !isDisabledByLimit) { onApplyTemplateLine(block.id, section, option.line); } }} className={`w-full rounded-md border px-2 py-1 text-left transition ${isOptionSelected ? 'border-emerald-300/45 bg-emerald-500/10' : isDisabledByLimit ? 'border-white/10 bg-black/30 opacity-50' : 'cursor-pointer border-white/20 bg-black/25 hover:bg-white/10'}`}>
                                          <div className="flex items-center justify-between gap-1">
                                            <div className="min-w-0 truncate text-[10px] font-semibold text-zinc-100">{option.summaryName}</div>
                                            <div className="flex items-center gap-1">
                                              {canAdjust && (
                                                <button type="button" onClick={(e) => {
                                                  e.stopPropagation();
                                                  if (isEditing) {
                                                    setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false }));
                                                    setTemplateDraftBySection((prev) => { const next = { ...prev }; delete next[pickerKey]; return next; });
                                                  } else {
                                                    setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: true }));
                                                    setTemplateDraftBySection((prev) => ({ ...prev, [pickerKey]: { optionLine: option.line, numbers: extractNumbers(option.line) } }));
                                                  }
                                                }} className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${isEditing ? 'border-white/40 bg-white/20 text-zinc-100' : 'border-white/25 bg-black/20 text-zinc-200 hover:bg-white/10'}`}>{isEditing ? '닫기' : '조정'}</button>
                                              )}
                                              {isOptionSelected && (
                                                <button type="button" onClick={(e) => { e.stopPropagation(); onRemoveTemplateLine(block.id, section, option.line); setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false })); setTemplateDraftBySection((prev) => { const next = { ...prev }; delete next[pickerKey]; return next; }); }} className="rounded border border-rose-300/30 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-100 hover:bg-rose-500/25">취소</button>
                                              )}
                                              <Tooltip content={<div className="max-w-[220px] whitespace-normal text-[11px] leading-snug">{option.detailDescription}</div>} position="top" theme="light" openOnClick>
                                                <button type="button" aria-label={`${option.summaryName} 상세 설명`} className="rounded border border-white/20 bg-black/25 p-0.5 text-zinc-300 hover:bg-white/10 hover:text-zinc-100"><Info className="h-3 w-3" /></button>
                                              </Tooltip>
                                            </div>
                                          </div>
                                          <div className="mt-0.5 text-[9px] font-medium text-zinc-400">[{option.kind}] {option.filterName}</div>
                                          <div className="mt-1 text-[9px] font-medium text-zinc-300">핵심 수식</div>
                                          <div className="text-[10px] text-zinc-200">{option.line}</div>
                                          <div className="mt-1 text-[9px] font-medium text-zinc-300">현재 파라미터</div>
                                          <div className="text-[9px] text-zinc-400">{formatLineParams(option.line, option.parameterCount)}</div>

                                          {/* 인라인 파라미터 프리셋 선택 */}
                                          {canAdjust && isEditing && activeDraft && (
                                            <div className="mt-1.5 rounded border border-white/20 bg-black/25 px-2 py-1.5" onClick={(e) => e.stopPropagation()}>
                                              <div className="text-[9px] font-medium text-zinc-400 mb-1.5">파라미터 조정</div>
                                              {(() => {
                                                const parts = splitLineByNumbers(activeDraft.optionLine);
                                                let currentNumberIndex = 0;
                                                const slotLabels: { label: string; numberIndex: number }[] = [];
                                                parts.forEach((part) => {
                                                  if (part.kind === 'number') {
                                                    // 이전 text 파트의 마지막 단어를 라벨로 사용
                                                    const prevParts = parts.slice(0, parts.indexOf(part)).filter((p) => p.kind === 'text');
                                                    const lastText = prevParts[prevParts.length - 1]?.value.trim() ?? '';
                                                    const labelWords = lastText.split(/\s+/);
                                                    slotLabels.push({ label: labelWords[labelWords.length - 1] ?? `값 ${currentNumberIndex + 1}`, numberIndex: currentNumberIndex });
                                                    currentNumberIndex += 1;
                                                  }
                                                });
                                                return slotLabels.map(({ label, numberIndex }) => {
                                                  const presetValues = option.presets?.[numberIndex] ?? [];
                                                  const currentValue = activeDraft.numbers[numberIndex] ?? '';
                                                  if (presetValues.length === 0) return null;
                                                  return (
                                                    <div key={`${pickerKey}-slot-${numberIndex}`} className="mb-1.5">
                                                      <div className="text-[9px] text-zinc-400 mb-0.5">{label}</div>
                                                      <div className="flex flex-wrap gap-1">
                                                        {presetValues.map((preset) => (
                                                          <button
                                                            key={`${pickerKey}-preset-${numberIndex}-${preset}`}
                                                            type="button"
                                                            onClick={() => {
                                                              setTemplateDraftBySection((prev) => {
                                                                const currentDraft = prev[pickerKey];
                                                                if (!currentDraft) return prev;
                                                                const nextNumbers = [...currentDraft.numbers];
                                                                nextNumbers[numberIndex] = preset;
                                                                return { ...prev, [pickerKey]: { ...currentDraft, numbers: nextNumbers } };
                                                              });
                                                            }}
                                                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition ${currentValue === preset ? 'border-emerald-300/50 bg-emerald-500/25 text-emerald-100' : 'border-white/20 bg-black/20 text-zinc-300 hover:bg-white/10 hover:text-zinc-100'}`}
                                                          >
                                                            {Number(preset).toLocaleString()}
                                                          </button>
                                                        ))}
                                                      </div>
                                                    </div>
                                                  );
                                                });
                                              })()}
                                              <div className="mt-1 flex justify-end gap-1">
                                                <button type="button" onClick={() => { setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false })); setTemplateDraftBySection((prev) => { const next = { ...prev }; delete next[pickerKey]; return next; }); }} className="rounded border border-white/20 bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 hover:bg-white/10">취소</button>
                                                <button type="button" onClick={() => { const currentDraft = templateDraftBySection[pickerKey]; if (!currentDraft) return; const replacedLine = replaceNumbers(currentDraft.optionLine, currentDraft.numbers).trim(); if (!replacedLine) return; onReplaceTemplateLine(block.id, section, option.line, replacedLine); setOpenAdvancedEditorBySection((prev) => ({ ...prev, [pickerKey]: false })); setTemplateDraftBySection((prev) => { const next = { ...prev }; delete next[pickerKey]; return next; }); }} className="rounded border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-500/30">적용</button>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}

                                    {/* ── 다음 단계 / 완료 버튼 ── */}
                                    {/* 생성 모드: 다음 단계 / 전략 완료 */}
                                    {!isEditMode && lines.length > 0 && hasNextSection && (
                                      <button
                                        type="button"
                                        onClick={goToNextSection}
                                        className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2 py-1.5 text-[11px] font-semibold text-zinc-100 transition hover:bg-white/20"
                                      >
                                        다음 단계 <ChevronRight className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    {!isEditMode && lines.length > 0 && !hasNextSection && (
                                      <button
                                        type="button"
                                        onClick={() => onCompleteStrategy(block.id)}
                                        disabled={!canCompleteStrategy}
                                        className={`mt-1 flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${canCompleteStrategy ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30' : 'cursor-not-allowed border-zinc-600 bg-zinc-800/50 text-zinc-500'}`}
                                      >
                                        전략 완료
                                      </button>
                                    )}
                                    {/* 편집 모드: 섹션 닫기 (저장) */}
                                    {isEditMode && lines.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => onReopenEditMode(block.id)}
                                        className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2 py-1.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
                                      >
                                        저장
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="relative z-10 flex flex-1 flex-col gap-1 px-2 py-1.5">
                                {lines.length === 0 ? (
                                  <div className="rounded-md border border-dashed border-white/20 bg-black/15 px-2 py-2 text-[11px] text-zinc-300">아직 선택된 필터가 없습니다.</div>
                                ) : (
                                  lines.map((line, lineIdx) => {
                                    const nodeKey = getNodeKey(block.id, section, lineIdx);
                                    return (
                                      <div key={`${nodeKey}:${line}`} data-node-section={section} data-node-key={nodeKey} className="touch-none">
                                        <div className="relative">
                                          <StrategyNodeCard section={section} line={line} editable={false} isActive={false} isSectionHighlighted={isCurrentSection} onActivate={() => { activateSection(section); openTemplatePicker(line); }} />
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onRemoveTemplateLine(block.id, section, line);
                                            }}
                                            className="absolute right-2 top-2 rounded border border-rose-300/30 bg-rose-500/15 p-1 text-rose-100 hover:bg-rose-500/25"
                                            title="전략 취소"
                                            aria-label="전략 취소"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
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
                    <div className="mt-2 rounded-md border border-dashed border-zinc-700 bg-zinc-950/30 px-3 py-2 text-sm text-zinc-500">각 섹션에서 필터를 1개씩 선택해 전략을 구성해 주세요.</div>
                  )}
                </div>
              </div>

              {canEditInBoard && infoOpenDataId === block.id && (
                <div
                  className="absolute inset-0 z-[70] rounded-xl bg-black/60 p-3"
                  onClick={() => setInfoOpenDataId(null)}
                >
                  <div
                    className="mx-auto mt-4 w-full max-w-xl rounded-xl border border-zinc-700 bg-zinc-950 p-4 shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="text-sm font-semibold text-zinc-100">정보 수정</div>
                      <button
                        type="button"
                        onClick={() => setInfoOpenDataId(null)}
                        className="rounded border border-zinc-600 bg-zinc-900/70 p-1 text-zinc-200 hover:bg-zinc-800"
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
                        className="h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
                        placeholder="전략 이름"
                      />
                      <input
                        value={block.summary}
                        onChange={(e) => updateDataSummary(block.id, e.target.value)}
                        onFocus={() => setSelectedDataId(block.id)}
                        className="h-9 w-full rounded-md border border-zinc-600 bg-zinc-950/70 px-3 text-sm text-zinc-100 outline-none focus:border-zinc-400"
                        placeholder="기본 정보 요약"
                      />
                    </div>
                  </div>
                </div>
              )}

              {canEditInBoard && scopeOpenDataId === block.id && (
                <div
                  className="absolute inset-0 z-[70] rounded-xl bg-black/60 p-3"
                  onClick={() => setScopeOpenDataId(null)}
                >
                  <div
                    className="mx-auto mt-2 h-[calc(100%-0.5rem)] w-full max-w-5xl rounded-xl border border-zinc-700 bg-zinc-950 p-4 shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="text-sm font-semibold text-zinc-100">종목/업종 선택</div>
                      <button
                        type="button"
                        onClick={() => setScopeOpenDataId(null)}
                        className="rounded border border-zinc-600 bg-zinc-900/70 p-1 text-zinc-200 hover:bg-zinc-800"
                        aria-label="닫기"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="h-[calc(100%-2rem)] overflow-y-auto pr-1">
                      <StrategyScopeEditor
                        block={block}
                        onChangeScope={(scope) => {
                          updateDataScope(block.id, scope);
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {visibleBlocks.length === 0 && (
          <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-900/40 px-5 py-6 text-sm text-zinc-500">오른쪽 `전략 생성`으로 전략을 추가해 주세요.</div>
        )}
      </div>
    </div>
  );
}
